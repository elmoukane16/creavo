"use client";

import { useT } from "@/lib/i18n/use-t";
import * as React from "react";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-field border border-field-line bg-field px-3 text-base sm:text-sm text-ink placeholder:text-muted transition-colors focus-visible:border-field-focus focus-visible:outline-none disabled:opacity-50 pointer-coarse:min-h-11 aria-[invalid=true]:border-danger";

export function Input({ className, placeholder, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const tr = useT();
  return <input className={cn(field, "h-10", className)} placeholder={tr(placeholder)} {...props} />;
}

export function Textarea({ className, placeholder, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const tr = useT();
  return <textarea className={cn(field, "min-h-24 py-2.5", className)} placeholder={tr(placeholder)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(field, "h-10 appearance-none text-ellipsis bg-(image:--field-chevron) bg-[length:14px] bg-[position:right_12px_center] bg-no-repeat pr-9", className)} {...props}>
      {children}
    </select>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-sm font-medium", className)} {...props} />;
}