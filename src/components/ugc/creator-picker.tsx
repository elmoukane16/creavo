"use client";

import * as React from "react";
import { Check, Mic, MicOff } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AiCreator } from "@/lib/ugc/types";
import { languages } from "@/lib/ugc/options";
import type { LanguageCode } from "@/lib/ugc/types";
import { ChoiceChips } from "./choice-chips";
import { CreatorAvatar } from "./creator-avatar";

type Gender = "all" | "female" | "male";
type Age = "all" | "18-24" | "25-34" | "35-44" | "45+";

export function CreatorPicker({ creators, source, value, language, onChange }: { creators: AiCreator[]; source: "demo" | "provider"; value: string | null; language: LanguageCode; onChange: (id: string) => void }) {
  const tr = useT();
  const [gender, setGender] = React.useState<Gender>("all");
  const [age, setAge] = React.useState<Age>("all");
  const list = creators.filter((c) => (gender === "all" || c.gender === gender) && (age === "all" || c.ageRange === age));
  const langLabel = (code: LanguageCode) => languages.find((l) => l.code === code)?.label ?? code;
  const langName = (code: LanguageCode) => tr(langLabel(code));

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <ChoiceChips<Gender> label={tr("Gender")} value={gender} onChange={setGender} options={[{ value: "all", label: "All" }, { value: "female", label: "Female" }, { value: "male", label: "Male" }]} />
        <ChoiceChips<Age> label={tr("Age appearance")} value={age} onChange={setAge} options={[{ value: "all", label: "Any age" }, { value: "18-24", label: "18–24" }, { value: "25-34", label: "25–34" }, { value: "35-44", label: "35–44" }, { value: "45+", label: "45+" }]} />
      </div>

      {list.length === 0 ? (
        <p className="rounded-field bg-cream/60 p-4 text-sm text-muted">{tr("No creators match these filters.")}</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
          {list.map((c) => {
            const supports = c.languages.includes(language);
            const selected = value === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button" aria-pressed={selected} disabled={!supports} onClick={() => onChange(c.id)}
                  className={cn("flex h-full w-full flex-col overflow-hidden rounded-card border text-left transition-colors disabled:cursor-not-allowed", selected ? "border-accent ring-1 ring-accent" : "border-line hover:border-field-line disabled:hover:border-line")}
                >
                  <div className="relative">
                    <CreatorAvatar creator={c} className={cn("aspect-[4/5] w-full", !supports && "opacity-40")} />
                    {c.isPlaceholder && <Badge tone="outline" className="absolute bottom-2 left-2 bg-surface/95 text-[10px]">{tr("Demo placeholder")}</Badge>}
                    {selected && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-ink text-paper" aria-label={tr("Selected")}><Check className="size-3.5" /></span>}
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    <p className="text-sm font-medium">{tr(c.name)} <span className="font-normal text-muted">· {c.ageRange}</span></p>
                    <p className="text-xs text-muted">{tr(c.style)}</p>
                    <p className="text-[11px] text-muted">{c.languages.map(langName).join(", ")}</p>
                    <p className={cn("mt-auto flex items-center gap-1 pt-1 text-[11px]", c.voiceAvailable ? "text-success" : "text-muted")}>
                      {c.voiceAvailable ? <Mic className="size-3" /> : <MicOff className="size-3" />}{c.voiceAvailable ? tr("Voice available") : tr("No voice")}
                    </p>
                    {!supports && <p className="text-[11px] text-accent-ink">{tr("Not available in {language}", { language: langName(language) })}</p>}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">{source === "demo" ? tr("Demo placeholders are generic illustrations, not real people. Licensed avatars appear here once a provider is connected.") : tr("Avatars supplied by your connected provider.")}</p>
    </div>
  );
}