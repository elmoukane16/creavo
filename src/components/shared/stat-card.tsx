import { T } from "@/lib/i18n/use-t";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

export function StatCard({ label, value, icon: Icon, hint }: { label: string; value: string; icon?: LucideIcon; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted"><T>{label}</T></p>
        {Icon && <span className="grid size-8 place-items-center rounded-field bg-cream"><Icon className="size-4" /></span>}
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-tight">{value}</p>
      {hint && <p className="mt-3 text-xs text-muted"><T>{hint}</T></p>}
    </Card>
  );
}
