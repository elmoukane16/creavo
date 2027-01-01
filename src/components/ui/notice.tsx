import { CircleAlert, CircleCheck, Info } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

const tones = {
  success: { icon: CircleCheck, className: "bg-success-soft text-success", role: "status" },
  danger: { icon: CircleAlert, className: "bg-danger-soft text-danger", role: "alert" },
  info: { icon: Info, className: "bg-cream text-ink", role: "status" },
} as const;

/** A message about what just happened. Its icon says the same as its colour. */
export function Notice({ tone, className, children, ...props }: { tone: keyof typeof tones } & React.HTMLAttributes<HTMLDivElement>) {
  const { icon: Icon, className: colours, role } = tones[tone];
  return (
    <div role={role} className={cn("flex items-start gap-2.5 rounded-field p-3.5 text-sm", colours, className)} {...props}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
