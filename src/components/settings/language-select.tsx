"use client";

import { useT } from "@/lib/i18n/use-t";
import { Label, Select } from "@/components/ui/input";
import { setLanguage, useLanguage, type AppLanguage } from "@/lib/language";

/** Takes effect at once and is kept on this device. */
export function LanguageSelect() {
  const tr = useT();
  return (
    <div>
      <Label htmlFor="lang">{tr("Language")}</Label>
      <Select id="lang" value={useLanguage()} onChange={(e) => setLanguage(e.target.value as AppLanguage)}><option value="en" lang="en">English</option><option value="fr" lang="fr">Français</option></Select>
      <p className="mt-1 text-xs text-muted">{tr("Takes effect at once and is kept on this device.")}</p>
    </div>
  );
}
