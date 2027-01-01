"use client";

import { useT } from "@/lib/i18n/use-t";
import * as React from "react";
import { cn } from "@/lib/utils";

export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table className={cn("w-full text-left text-sm max-md:block max-md:[&_tbody]:block max-md:[&_thead]:sr-only max-md:[&_tr]:block max-md:[&_tr]:border-b max-md:[&_tr]:border-line max-md:[&_tr]:py-3", className)} {...props} />
    </div>
  );
}
export function Th({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn("whitespace-nowrap border-b border-line px-5 py-3 text-xs font-medium text-muted", className)} {...props} />;
}
/** `label` names the value on a phone, where each row is shown as a card without column headings. */
export function Td({ className, label, children, ...props }: React.TdHTMLAttributes<HTMLTableCellElement> & { label?: string }) {
  const tr = useT();
  return (
    <td className={cn("whitespace-nowrap border-b border-line px-5 py-3.5 align-middle max-md:flex max-md:items-center max-md:justify-between max-md:gap-4 max-md:whitespace-normal max-md:border-0 max-md:px-4 max-md:py-1.5", className)} {...props}>
      {label && <span className="shrink-0 text-xs text-muted md:hidden">{tr(label)}</span>}
      <div className="min-w-0 max-md:ml-auto max-md:break-words max-md:text-right md:contents">{children}</div>
    </td>
  );
}