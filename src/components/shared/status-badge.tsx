"use client";

import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";

const map: Record<string, "success" | "danger" | "accent" | "neutral" | "outline" | "dark"> = {
  active: "success", live: "success", paid: "success", delivered: "success", connected: "success", published: "success",
  returned: "danger", failed: "danger", error: "danger", "on pause": "neutral", "not generated": "danger",
  pending: "accent", processing: "accent", shipped: "dark", draft: "neutral", refunded: "outline", cancelled: "outline",
  archived: "outline", "low stock": "accent", "out of stock": "outline", disconnected: "outline", "needs setup": "accent",
};

const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** `label` replaces the word shown, for translated screens; the colour still follows the status. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tr = useT();
  return <Badge tone={map[status.toLowerCase()] ?? "neutral"}>{label ?? up(tr(status))}</Badge>;
}