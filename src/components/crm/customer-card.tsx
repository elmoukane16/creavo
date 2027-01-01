import Link from "next/link";
import { CalendarClock, ChevronRight, Phone } from "lucide-react";
import { Avatar } from "@/components/shared/avatar";
import { Badge } from "@/components/ui/badge";
import { telLink } from "@/lib/crm/phone";
import { customerStatus, type CustomerRow, type CustomerStats } from "@/lib/crm/summary";
import { today, useCrm } from "./use-crm";

export function StatusPill({ stats }: { stats: CustomerStats }) {
  const { t } = useCrm();
  const status = customerStatus(stats);
  return <Badge tone={status === "returning" ? "success" : status === "new" ? "accent" : "neutral"} className="shrink-0 whitespace-nowrap">{t.status[status]}</Badge>;
}

/** One customer on a phone: the card opens the profile, the button calls. */
export function CustomerCard({ row: { customer: c, stats } }: { row: CustomerRow }) {
  const { t, money, date } = useCrm();
  const due = !!c.followUpOn && c.followUpOn <= today();
  return (
    <li className="flex items-stretch border-b border-line last:border-0">
      <Link href={`/customers/${c.id}`} className="flex min-w-0 flex-1 gap-3 py-4 pl-4 active:bg-cream">
        <Avatar name={c.name} className="size-10 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words font-semibold">{c.name}</span>
          <span className="mt-0.5 block truncate text-sm text-muted">{c.phone}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"><StatusPill stats={stats} /><span><span className="font-medium">{t.orders(stats.orders.length)}</span><span className="text-muted"> · {money(stats.paid) || t.noPaid}</span></span></span>
          {(c.tags.length > 0 || due) && (
            <span className="mt-2 flex flex-wrap gap-1.5">
              {due && <Badge tone="accent"><CalendarClock className="size-3" /> {t.followUpOn(date(c.followUpOn!))}</Badge>}
              {c.tags.slice(0, 3).map((tag) => <Badge key={tag} tone="outline" className="max-w-32"><span className="truncate">{tag}</span></Badge>)}
              {c.tags.length > 3 && <Badge tone="outline">+{c.tags.length - 3}</Badge>}
            </span>
          )}
        </span>
        <ChevronRight className="mt-3 size-4 shrink-0 text-muted" aria-hidden />
      </Link>
      <a href={telLink(c.phone)} aria-label={`${t.call}: ${c.name}`} className="my-3 mr-2 grid w-12 shrink-0 place-items-center rounded-field active:bg-cream"><span className="grid size-10 place-items-center rounded-full bg-cream"><Phone className="size-4" /></span></a>
    </li>
  );
}
