import * as React from "react";
import { cn } from "@/lib/utils";

/** Native checkbox styled as a switch (works in server components, form-friendly). */
export function Switch({ className, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label className={cn("relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center", className)}>
      <input type="checkbox" className="peer sr-only" {...props} />
      <span className="absolute inset-0 rounded-full border border-field-line bg-field transition-colors duration-200 peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
      <span className="absolute left-0.5 size-5 rounded-full bg-muted transition duration-200 peer-checked:bg-on-accent peer-checked:translate-x-5" />
    </label>
  );
}