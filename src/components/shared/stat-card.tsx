import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { DemoBadge } from "./demo-badge";
import { cn } from "@/lib/utils";

export function StatCard({ label, value, delta, icon: Icon, hint, demo = true }: {
  label: string; value: string; delta?: number; icon?: LucideIcon; hint?: string; /** false when the value comes from real saved data. */ demo?: boolean;
}) {
  const up = (delta ?? 0) >= 0;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm text-muted">{label} {demo && <DemoBadge />}</p>
        {Icon && <span className="grid size-8 place-items-center rounded-lg bg-cream"><Icon className="size-4" /></span>}
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight">{value}</p>
      <div className="mt-3 flex items-center gap-2 text-xs">
        {delta !== undefined && (
          <span className={cn("inline-flex items-center gap-0.5 font-medium", up ? "text-success" : "text-accent-ink")}>
            {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(delta)}%
          </span>
        )}
        {hint && <span className="text-muted">{hint}</span>}
      </div>
    </Card>
  );
}