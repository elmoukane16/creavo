import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      tone: {
        neutral: "bg-cream text-ink",
        /** Waiting for the merchant. Gold stays for main buttons and the open page. */
        accent: "border border-field-line text-ink",
        success: "bg-success-soft text-success",
        danger: "bg-danger-soft text-danger",
        outline: "border border-field-line text-muted",
        dark: "bg-ink text-paper",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

/** Success carries a tick and trouble a warning sign, so neither rests on colour alone. */
export function Badge({ className, tone, children, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props}>{tone === "success" && <Check aria-hidden className="size-3 shrink-0" strokeWidth={3} />}{tone === "danger" && <TriangleAlert aria-hidden className="size-3 shrink-0" />}{children}</span>;
}