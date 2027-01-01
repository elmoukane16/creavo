import { T } from "@/lib/i18n/use-t";
import * as React from "react";
import { type LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="orb size-14"><Icon className="size-6" /></span>
      <p className="mt-5 text-base font-semibold"><T>{title}</T></p>
      <p className="mt-1 max-w-sm text-sm text-muted"><T>{description}</T></p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}