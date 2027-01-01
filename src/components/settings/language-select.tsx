"use client";

import { Label, Select } from "@/components/ui/input";
import { setLanguage, useLanguage, type AppLanguage } from "@/lib/language";

/** Takes effect at once and is kept on this device. */
export function LanguageSelect() {
  return (
    <div>
      <Label htmlFor="lang">Language</Label>
      <Select id="lang" value={useLanguage()} onChange={(e) => setLanguage(e.target.value as AppLanguage)}><option value="en">English</option><option value="fr">Français</option></Select>
      <p className="mt-1 text-xs text-muted">Customers and the phone tabs are in both languages. Other screens are in English for now.</p>
    </div>
  );
}
