import { Card } from "@/components/ui/card";
import { Thumb } from "@/components/shared/thumb";
import { Badge } from "@/components/ui/badge";
import type { HistoryItem } from "@/lib/data/studio";

export function HistoryGrid({ items, aspect = "aspect-video" }: { items: HistoryItem[]; aspect?: string }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {items.map((it, i) => (
        <Card key={it.id} className="overflow-hidden transition-shadow hover:shadow-sm">
          <Thumb seed={i} className={`${aspect} w-full rounded-none`} />
          <div className="p-3">
            <p className="truncate text-sm font-medium">{it.title}</p>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span>{it.meta}</span>
              <Badge tone="outline">{it.when}</Badge>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}