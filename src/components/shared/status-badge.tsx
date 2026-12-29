import { Badge } from "@/components/ui/badge";

const map: Record<string, "success" | "accent" | "neutral" | "outline" | "dark"> = {
  active: "success", live: "success", paid: "success", delivered: "success", connected: "success", published: "success",
  pending: "accent", processing: "accent", shipped: "dark", draft: "neutral", refunded: "outline", cancelled: "outline",
  archived: "outline", "low stock": "accent", "out of stock": "outline", disconnected: "outline", "needs setup": "accent",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={map[status.toLowerCase()] ?? "neutral"} className="capitalize">{status}</Badge>;
}