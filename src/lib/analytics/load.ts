import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow } from "@/lib/supabase/rows";
import type { Order, Store } from "@/lib/commerce/types";
import { listStores } from "@/lib/commerce/repository";
import { toSales, type OrderLine, type Sale, type Sources } from "./report";

const PAGE = 1000; // the most one request returns
type Answer = PromiseLike<{ data: object[] | null; error: { code?: string } | null }>;

/** Every row, a page at a time: totals must not stop at the first thousand. `optional` tables may not exist yet. */
async function all<T>(read: (from: number, to: number) => Answer, optional = false): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (optional && (error?.code === "42P01" || error?.code === "PGRST205")) return [];
    if (error || !data) throw new Error("Could not load your sales.");
    rows.push(...data.map((r) => fromRow<T>(r)));
    if (data.length < PAGE) return rows;
  }
}

const COLUMNS = "id,store_id,reference,customer_name,customer_contact,items,total,currency,status,payment,ordered_on,city,product_name,page_id,source";

export async function loadSales(): Promise<{ sales: Sale[]; stores: Store[] }> {
  if (!supabaseEnabled) return { sales: [], stores: [] };
  const db = browserClient();
  const orders = async () => {
    const read = (columns: string) => all<Order>((from, to) => db.from("orders").select(columns).order("ordered_on").order("id").range(from, to).returns<object[]>());
    const probe = await db.from("orders").select("channel").limit(1); // arrives with migration 0012
    return read(probe.error?.code === "42703" ? COLUMNS : `${COLUMNS},channel`);
  };
  const [list, products, pages, lines, stores] = await Promise.all([
    orders(),
    all<Sources["products"][number]>((from, to) => db.from("products").select("id,name,target_country").order("id").range(from, to)),
    all<Sources["pages"][number]>((from, to) => db.from("landing_pages").select("id,product_id").order("id").range(from, to)),
    all<OrderLine>((from, to) => db.from("order_items").select("id,order_id,product_id,name,unit_price,quantity,line_total").order("id").range(from, to), true),
    listStores(),
  ]);
  return {
    stores,
    sales: toSales(list.map((o) => ({ ...o, total: Number(o.total) })), { products, pages, lines: lines.map((l) => ({ ...l, unitPrice: Number(l.unitPrice), lineTotal: l.lineTotal == null ? null : Number(l.lineTotal) })) }),
  };
}
