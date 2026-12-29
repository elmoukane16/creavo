import { Badge } from "@/components/ui/badge";
import { isDemoData } from "@/lib/config";

/** Small tag marking sample figures. Renders nothing once real data is connected. */
export function DemoBadge({ className }: { className?: string }) {
  if (!isDemoData) return null;
  return <Badge tone="accent" className={className} title="Sample data for demonstration">Demo</Badge>;
}