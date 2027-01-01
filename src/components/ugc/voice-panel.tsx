"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Select } from "@/components/ui/input";
import type { AiCreator } from "@/lib/ugc/types";
import { languages, voiceTones } from "@/lib/ugc/options";
import { voicesFor } from "@/lib/ugc/voices";
import { ChoiceChips } from "./choice-chips";
import type { DraftUpdate, UgcDraft } from "./draft";

export function VoicePanel({ creators, draft, onChange }: { creators: AiCreator[]; draft: UgcDraft; onChange: DraftUpdate }) {
  const tr = useT();
  const creator = creators.find((c) => c.id === draft.creatorId);
  const available = voicesFor(creator, draft.language, draft.voiceGender);
  const voice = available.find((v) => v.id === draft.voiceId);
  const accents = voice?.accents?.[draft.language];
  const langLabel = languages.find((l) => l.code === draft.language)?.label;

  // Keep the selection valid when language, gender or creator changes.
  React.useEffect(() => {
    if (available.length === 0) { if (draft.voiceId) onChange({ voiceId: null, voiceAccent: null }); return; }
    if (!available.some((v) => v.id === draft.voiceId)) onChange({ voiceId: available[0].id, voiceAccent: available[0].accents?.[draft.language]?.[0] ?? null });
  }, [available, draft.voiceId, draft.language, onChange]);

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1.5 text-sm font-medium">{tr("Language")}</p>
        <ChoiceChips label={tr("Language")} value={draft.language} onChange={(language) => onChange({ language })} options={languages.map((l) => ({ value: l.code, label: l.label }))} />
      </div>

      {!creator ? (
        <p className="flex items-start gap-2 rounded-field bg-cream/60 p-3 text-sm text-muted"><Info className="mt-0.5 size-4 shrink-0" /> {tr("Choose a creator to see the voices available in this language: {language}.", { language: tr(langLabel) })}</p>
      ) : available.length === 0 && !creator.voiceAvailable ? (
        <p role="status" className="rounded-field bg-accent-soft p-3 text-sm text-accent-ink">{tr("{name} has no voice available. Pick another creator.", { name: creator.name })}</p>
      ) : (
        <>
          <div>
            <p className="mb-1.5 text-sm font-medium">{tr("Voice gender")}</p>
            <ChoiceChips label={tr("Voice gender")} value={draft.voiceGender} onChange={(voiceGender) => onChange({ voiceGender })} options={[{ value: "female", label: "Female" }, { value: "male", label: "Male" }]} />
          </div>
          {available.length === 0 ? (
            <p role="status" className="rounded-field bg-accent-soft p-3 text-sm text-accent-ink">{tr("No {voiceGender} voice is available for {langLabel} with {name}. Try the other voice gender or another creator.", { voiceGender: tr(draft.voiceGender === "female" ? "Female" : "Male").toLowerCase(), langLabel: tr(langLabel ?? "").toLowerCase(), name: creator.name })}</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="voice" className="mb-1.5 block text-sm font-medium">{tr("Voice")}</label>
                <Select id="voice" value={draft.voiceId ?? ""} onChange={(e) => onChange({ voiceId: e.target.value, voiceAccent: available.find((v) => v.id === e.target.value)?.accents?.[draft.language]?.[0] ?? null })}>
                  {available.map((v) => <option key={v.id} value={v.id}>{tr(v.label)}</option>)}
                </Select>
              </div>
              <div>
                <label htmlFor="voice-tone" className="mb-1.5 block text-sm font-medium">{tr("Tone")}</label>
                <Select id="voice-tone" value={draft.voiceTone} onChange={(e) => onChange({ voiceTone: e.target.value })}>
                  {voiceTones.map((t) => <option key={t} value={t}>{tr(t)}</option>)}
                </Select>
              </div>
              {accents && accents.length > 0 && (
                <div>
                  <label htmlFor="voice-accent" className="mb-1.5 block text-sm font-medium">{tr("Accent")}</label>
                  <Select id="voice-accent" value={draft.voiceAccent ?? accents[0]} onChange={(e) => onChange({ voiceAccent: e.target.value })}>
                    {accents.map((a) => <option key={a} value={a}>{tr(a)}</option>)}
                  </Select>
                </div>
              )}
              <div className={accents && accents.length > 0 ? "" : "sm:col-span-1"}>
                <label htmlFor="voice-speed" className="mb-1.5 flex justify-between text-sm font-medium"><span>{tr("Speaking speed")}</span><span className="font-normal text-muted">{draft.voiceSpeed.toFixed(2)}×</span></label>
                <input id="voice-speed" type="range" min={0.8} max={1.2} step={0.05} value={draft.voiceSpeed} onChange={(e) => onChange({ voiceSpeed: Number(e.target.value) })} className="w-full accent-accent" />
              </div>
            </div>
          )}
        </>
      )}
      <p className="text-xs text-muted">{tr("Sample voice catalog. Only voices a creator supports for the chosen language are listed; final availability depends on the connected provider.")}</p>
    </div>
  );
}