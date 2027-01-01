"use client";

import { setLanguage } from "@/lib/language";
import { cn } from "@/lib/utils";
import { useCrm } from "./use-crm";

export function LanguageToggle() {
  const { language, t } = useCrm();
  return (
    <div role="group" aria-label={t.language} className="inline-flex shrink-0 rounded-full border border-line bg-field p-1">
      {(["en", "fr"] as const).map((l) => (
        <button key={l} type="button" lang={l} aria-label={l === "en" ? "English" : "Français"} aria-pressed={language === l} onClick={() => setLanguage(l)}
          className={cn("h-8 min-w-10 rounded-full px-2 text-xs font-semibold pointer-coarse:h-10 pointer-coarse:min-w-11", language === l ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}
