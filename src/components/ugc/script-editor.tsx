"use client";

import * as React from "react";
import { Check, Copy, FileText, Info, Loader2, RefreshCw, Save, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { ChoiceChips } from "./choice-chips";
import type { DraftUpdate, UgcDraft } from "./draft";
import { languages } from "@/lib/ugc/options";
import { estimateSeconds, outlineFromProduct, scriptText, sectionMeta, wordCount } from "@/lib/ugc/script";
import { briefFor, generateScripts, ProviderNotConfiguredError, saveScriptVersion } from "@/lib/ugc/service";
import { ugcRepository } from "@/lib/ugc";
import type { ScriptSections, UgcScript } from "@/lib/ugc/types";
import { tones } from "@/lib/products/options";
import type { Product } from "@/lib/products/types";

type Notice = { kind: "dev" | "error" | "info"; text: string } | null;

export function ScriptEditor({ product, ownerId, draft, onChange }: { product: Product; ownerId: string; draft: UgcDraft; onChange: DraftUpdate }) {
  const tr = useT();
  const [versions, setVersions] = React.useState<UgcScript[]>([]);
  const [alternatives, setAlternatives] = React.useState<ScriptSections[]>([]);
  const [altIndex, setAltIndex] = React.useState(0);
  const [busy, setBusy] = React.useState<"generate" | "save" | null>(null);
  const [notice, setNotice] = React.useState<Notice>(null);
  const [copied, setCopied] = React.useState(false);
  const rtl = languages.find((l) => l.code === draft.language)?.rtl;

  const loadVersions = React.useCallback(async () => {
    try { setVersions(await ugcRepository.listScripts(ownerId, product.id)); } catch { setVersions([]); }
  }, [ownerId, product.id]);
  React.useEffect(() => { setAlternatives([]); void loadVersions(); }, [loadVersions]);

  const text = scriptText(draft.sections);
  const words = wordCount(text);
  const seconds = estimateSeconds(text);
  const saved = versions.find((v) => v.id === draft.scriptId);
  const dirty = text.length > 0 && (!saved || scriptText(saved.sections) !== text);

  function setSection(key: keyof ScriptSections, value: string) {
    onChange({ sections: { ...draft.sections, [key]: value }, scriptSource: "manual" });
  }

  async function generate() {
    setBusy("generate"); setNotice(null);
    try {
      const alts = await generateScripts({ product: briefFor(product), videoType: draft.videoType, language: draft.language, durationSec: draft.durationSec, tone: draft.marketingTone }, 3);
      if (alts.length === 0) throw new Error("The provider returned no script variations.");
      setAlternatives(alts); setAltIndex(0);
      onChange({ sections: alts[0], scriptId: null, scriptSource: "ai" });
    } catch (e) {
      setNotice(e instanceof ProviderNotConfiguredError
        ? { kind: "dev", text: "Development mode: no AI script provider is connected, so nothing was generated. Write your script below or start from the product outline." }
        : { kind: "error", text: e instanceof Error ? e.message : "Script generation failed." });
    } finally { setBusy(null); }
  }

  function prefill() {
    const o = outlineFromProduct(product);
    onChange({ sections: { ...draft.sections, product: o.product, benefits: o.benefits }, scriptSource: draft.scriptSource === "ai" ? "manual" : "outline" });
    setNotice({ kind: "info", text: "Filled the product introduction and benefits from your saved product. Write the hook, problem and call to action yourself." });
  }

  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { setNotice({ kind: "error", text: "Could not copy. Select the text and copy it manually." }); }
  }

  async function save() {
    setBusy("save"); setNotice(null);
    try {
      const s = await saveScriptVersion({ ownerId, productId: product.id, language: draft.language, videoType: draft.videoType, sections: draft.sections, source: draft.scriptSource });
      await loadVersions();
      onChange({ scriptId: s.id });
      setNotice({ kind: "info", text: `Saved as version ${s.version}.` });
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof Error ? e.message : "Could not save the script." });
    } finally { setBusy(null); }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="mk-tone" className="mb-1.5 block text-sm font-medium">{tr("Marketing tone")}</label>
          <Select id="mk-tone" value={draft.marketingTone} onChange={(e) => onChange({ marketingTone: e.target.value })}>{tones.map((t) => <option key={t} value={t}>{tr(t)}</option>)}</Select>
        </div>
        <dl className="rounded-field bg-cream/60 px-3 py-2 text-xs text-muted">
          <div className="flex justify-between gap-2"><dt>{tr("Country")}</dt><dd className="text-ink">{tr(product.targetCountry)}</dd></div>
          <div className="flex justify-between gap-2"><dt>{tr("Audience")}</dt><dd className="truncate text-ink">{product.targetAudience}</dd></div>
        </dl>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="accent" onClick={generate} disabled={busy !== null}>
          {busy === "generate" ? <Loader2 className="animate-spin" /> : text ? <RefreshCw /> : <Sparkles />}{alternatives.length > 0 ? tr("Regenerate 3 variations") : text ? tr("Regenerate") : tr("Generate 3 variations")}
        </Button>
        <Button type="button" variant="outline" onClick={prefill}><FileText /> {tr("Prefill from product")}</Button>
      </div>

      {notice && (
        <p role="status" className={`flex items-start gap-2 rounded-field p-3 text-sm ${notice.kind === "error" ? "bg-danger-soft text-danger" : notice.kind === "dev" ? "bg-danger-soft text-danger" : "bg-cream/60"}`}>
          <Info className="mt-0.5 size-4 shrink-0" />{tr(notice.text)}
        </p>
      )}

      {alternatives.length > 1 && (
        <div>
          <p className="mb-1.5 text-sm font-medium">{tr("Script variations")}</p>
          <ChoiceChips label={tr("Script variations")} value={altIndex} onChange={(i) => { setAltIndex(i); onChange({ sections: alternatives[i], scriptId: null, scriptSource: "ai" }); }} options={alternatives.map((_, i) => ({ value: i, label: `Variation ${i + 1}` }))} />
        </div>
      )}

      <div className="space-y-4">
        {sectionMeta.map((m, i) => (
          <div key={m.key}>
            <label htmlFor={`script-${m.key}`} className="mb-1.5 flex items-baseline justify-between text-sm font-medium"><span>{i + 1}. {tr(m.label)}</span><span className="text-xs font-normal text-muted">{tr(m.hint)}</span></label>
            <Textarea id={`script-${m.key}`} dir={rtl ? "rtl" : "ltr"} rows={m.key === "benefits" ? 4 : 3} value={draft.sections[m.key]} onChange={(e) => setSection(m.key, e.target.value)} placeholder={tr(m.hint)} />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-xs text-muted">
          {tr("{words} words · about {seconds} s spoken (estimate)", { words, seconds })}
          {seconds > draft.durationSec + 3 && <span className="ml-2 text-accent-ink">{tr("Longer than the {durationSec}s video.", { durationSec: draft.durationSec })}</span>}
          {dirty && <span className="ml-2 text-accent-ink">{tr("Unsaved changes")}</span>}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={copy} disabled={!text}>{copied ? <Check /> : <Copy />}{copied ? tr("Copied") : tr("Copy text")}</Button>
          <Button type="button" size="sm" onClick={save} disabled={!text || busy !== null || !dirty}>{busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} {tr("Save version")}</Button>
        </div>
      </div>

      {versions.length > 0 && (
        <div>
          <p className="mb-1.5 text-sm font-medium">{tr("Saved versions")}</p>
          <ChoiceChips label={tr("Saved script versions")} value={draft.scriptId ?? ""} onChange={(id) => { const v = versions.find((x) => x.id === id); if (v) onChange({ sections: v.sections, scriptId: v.id, scriptSource: v.source }); }}
            options={versions.map((v) => ({ value: v.id, label: `v${v.version}`, hint: v.source }))} />
        </div>
      )}
      <p className="text-xs text-muted">{tr("Scripts are written only from the facts saved on your product. Check every line before generating: STORAVID never adds claims, discounts or testimonials for you.")}</p>
    </div>
  );
}