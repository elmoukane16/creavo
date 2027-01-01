import { Badge } from "@/components/ui/badge";

const map: Record<string, "success" | "accent" | "neutral" | "outline" | "dark"> = {
  active: "success", live: "success", paid: "success", delivered: "success", connected: "success", published: "success",
  pending: "accent", processing: "accent", shipped: "dark", draft: "neutral", refunded: "outline", cancelled: "outline",
  archived: "outline", "low stock": "accent", "out of stock": "outline", disconnected: "outline", "needs setup": "accent",
};

/** `label` replaces the word shown, for translated screens; the colour still follows the status. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge tone={map[status.toLowerCase()] ?? "neutral"} className="capitalize">{label ?? status}</Badge>;
}