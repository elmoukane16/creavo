"use client";

import * as React from "react";
import { Suspense } from "react";
import { useT } from "@/lib/i18n/use-t";
import { SegmentedFilter } from "@/components/ui/tabs";
import { useUser } from "@/components/providers/user-provider";
import { useCreators } from "@/lib/ugc/use-creators";
import { languageFromProduct, languages, videoTypes } from "@/lib/ugc/options";
import { emptySections, scriptText } from "@/lib/ugc/script";
import { getCapabilities, refreshJob, retryJob, saveScriptVersion, startJob } from "@/lib/ugc/service";
import { ugcRepository } from "@/lib/ugc";
import { assetRepository } from "@/lib/assets";
import type { ProviderCapabilities, UgcProject, VideoGenerationJob } from "@/lib/ugc/types";
import { voices } from "@/lib/ugc/voices";
import { useAutosave } from "@/lib/use-autosave";
import { Button } from "@/components/ui/button";
import { Save } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { CreatorPicker } from "./creator-picker";
import { defaultDraft, type UgcDraft } from "./draft";
import { PreviewPanel } from "./preview-panel";
import { ProductPanel } from "./product-panel";
import { ScriptEditor } from "./script-editor";
import { StudioSection } from "./studio-section";
import { useSelectedProduct } from "./use-selected-product";
import { VideoLibrary } from "./video-library";
import { VideoSettings } from "./video-settings";
import { VideoTypePicker } from "./video-type-picker";
import { VoicePanel } from "./voice-panel";
import { WorkflowSteps } from "./workflow-steps";

type Tab = "create" | "library";

function Studio() {
  const tr = useT();
  const user = useUser();
  const { products, error, loading, selected, linkedProductMissing, select } = useSelectedProduct();
  const [tab, setTab] = React.useState<Tab>("create");
  const [draft, setDraft] = React.useState<UgcDraft>(defaultDraft);
  const [caps, setCaps] = React.useState<ProviderCapabilities | null>(null);
  const [job, setJob] = React.useState<VideoGenerationJob | null>(null);
  const [project, setProject] = React.useState<UgcProject | null>(null);
  const [videoUrl, setVideoUrl] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const { creators, source: creatorSource } = useCreators();
  const update = React.useCallback((patch: Partial<UgcDraft>) => setDraft((d) => ({ ...d, ...patch })), []);
  React.useEffect(() => { void getCapabilities().then(setCaps); }, []);

  /** A saved project being reopened while its product is still loading. */
  const reopening = React.useRef<UgcProject | null>(null);

  const apply = (p: UgcProject) => {
    setDraft((d) => ({
      ...d, creatorId: p.creatorId || null, videoType: p.videoType, language: p.language, voiceId: p.voiceId || null,
      voiceGender: voices.find((v) => v.id === p.voiceId)?.gender ?? d.voiceGender, voiceSpeed: p.voiceSpeed, voiceTone: p.voiceTone,
      voiceAccent: p.voiceAccent, aspectRatio: p.aspectRatio, durationSec: p.durationSec, subtitles: p.subtitles, background: p.background,
      sections: p.scriptSections ?? { ...emptySections, product: p.scriptText }, scriptId: p.scriptId || null,
    }));
    // A generated project is a record of what was submitted: editing it starts a new draft.
    setProject(p.status === "draft" ? p : null);
    setJob(null); setVideoUrl(null); setFormError(null);
  };

  function open(p: UgcProject) {
    setTab("create");
    if (selected?.id === p.productId) return apply(p);
    reopening.current = p;
    select(p.productId);
  }

  // Apply product defaults whenever the selected product changes; the previous product's script never carries over.
  const productId = selected?.id;
  React.useEffect(() => {
    if (!selected) return;
    const saved = reopening.current;
    if (saved?.productId === selected.id) { reopening.current = null; apply(saved); return; }
    setDraft((d) => ({ ...defaultDraft, creatorId: d.creatorId, durationSec: d.durationSec, aspectRatio: d.aspectRatio, subtitles: d.subtitles, background: d.background, videoType: d.videoType,
      language: languageFromProduct(selected.targetLanguage), marketingTone: selected.marketingTone }));
    setJob(null); setProject(null); setVideoUrl(null); setFormError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const creator = creators.find((c) => c.id === draft.creatorId);
  const text = scriptText(draft.sections);
  const issues: string[] = [];
  if (!selected) issues.push("Select a product");
  if (!creator) issues.push("Choose a creator");
  else if (!creator.languages.includes(draft.language)) issues.push(tr("{name} does not support {label}", { name: tr(creator.name), label: tr(languages.find((l) => l.code === draft.language)?.label) }));
  else if (!creator.voiceAvailable) issues.push(`${creator.name} has no voice available`);
  else if (!draft.voiceId) issues.push("Choose a voice");
  if (text.length < 20) issues.push("Write or generate a script");

  function buildProject(id: string, status: UgcProject["status"], scriptId: string): UgcProject {
    const now = new Date().toISOString();
    return {
      id, ownerId: user.id, productId: selected!.id, title: `${selected!.name} — ${videoTypes.find((t) => t.id === draft.videoType)?.label}`,
      creatorId: draft.creatorId ?? "", videoType: draft.videoType, language: draft.language, voiceId: draft.voiceId ?? "", voiceSpeed: draft.voiceSpeed,
      voiceTone: draft.voiceTone, voiceAccent: draft.voiceAccent, aspectRatio: draft.aspectRatio, durationSec: draft.durationSec, subtitles: draft.subtitles,
      background: draft.background, scriptId, scriptText: text, scriptSections: draft.sections, status,
      createdAt: project?.id === id ? project.createdAt : now, updatedAt: now,
    };
  }

  const draftId = project?.status === "draft" && project.productId === selected?.id ? project.id : null;
  async function persistDraft() {
    const p = buildProject(draftId ?? crypto.randomUUID(), "draft", draft.scriptId ?? "");
    await ugcRepository.saveProject(p);
    setProject(p);
  }
  const autosaved = useAutosave(draftId, JSON.stringify(draft), persistDraft);

  async function saveDraft() {
    setFormError(null);
    try { await persistDraft(); }
    catch (e) { setFormError(e instanceof Error ? e.message : "Could not save the project."); }
  }

  async function generate() {
    if (!selected || !creator || !draft.voiceId || issues.length) return;
    setGenerating(true); setFormError(null); setVideoUrl(null);
    try {
      let scriptId = draft.scriptId;
      if (!scriptId) {
        const s = await saveScriptVersion({ ownerId: user.id, productId: selected.id, language: draft.language, videoType: draft.videoType, sections: draft.sections, source: draft.scriptSource });
        scriptId = s.id; setDraft((d) => ({ ...d, scriptId: s.id }));
      }
      const p = buildProject(draftId ?? crypto.randomUUID(), "queued", scriptId);
      await ugcRepository.saveProject(p);
      setProject(p);
      setJob(await startJob(p, selected));
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not start the generation.");
    } finally { setGenerating(false); }
  }

  async function retry() {
    if (!job || !project || !selected) return;
    setGenerating(true);
    try { setJob(await retryJob(job, project, selected)); } finally { setGenerating(false); }
  }

  // Track the active job while a real provider is working on it.
  React.useEffect(() => {
    if (!job || !project || !job.externalId || (job.status !== "queued" && job.status !== "processing")) return;
    const t = setInterval(async () => { setJob(await refreshJob(job, project)); }, 4000);
    return () => clearInterval(t);
  }, [job, project]);

  // Pick up the finished asset for the latest job, if a real provider produced one.
  React.useEffect(() => {
    if (job?.status !== "completed" || !job.assetId) return;
    void assetRepository.list().then((all) => setVideoUrl(all.find((a) => a.id === job.assetId)?.url ?? null));
  }, [job]);

  return (
    <>
      <div className="mb-6"><SegmentedFilter<Tab> value={tab} onChange={setTab} options={[{ value: "create", label: "Create video" }, { value: "library", label: "Video library" }]} /></div>

      {tab === "library" ? <VideoLibrary onCreate={() => setTab("create")} onOpen={open} /> : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <WorkflowSteps steps={[
              { id: "step-1", label: "Product", done: Boolean(selected) },
              { id: "step-2", label: "Creator", done: Boolean(creator?.languages.includes(draft.language)) },
              { id: "step-3", label: "Style", done: Boolean(selected) },
              { id: "step-4", label: "Voice", done: Boolean(draft.voiceId) },
              { id: "step-5", label: "Script", done: text.length >= 20 },
              { id: "step-6", label: "Settings", done: Boolean(selected) },
            ]} />
            <StudioSection step={1} title={tr("Product")} description={tr("Every video is linked to a saved product.")}>
              <ProductPanel products={products} selected={selected} loading={loading} error={error} linkedProductMissing={linkedProductMissing} onSelect={select} />
            </StudioSection>
            {selected && (
              <>
                <StudioSection step={2} title={tr("AI creator")} description={tr("Choose who presents your product.")}>
                  <CreatorPicker creators={creators} source={creatorSource} value={draft.creatorId} language={draft.language} onChange={(creatorId) => update({ creatorId })} />
                </StudioSection>
                <StudioSection step={3} title={tr("Video style")} description={tr("Pick the format of the video.")}>
                  <VideoTypePicker value={draft.videoType} onChange={(videoType) => update({ videoType })} />
                </StudioSection>
                <StudioSection step={4} title={tr("Language and voice")}>
                  <VoicePanel creators={creators} draft={draft} onChange={update} />
                </StudioSection>
                <StudioSection step={5} title={tr("Script")} description={tr("Hook, problem, product, benefits and call to action.")}>
                  <ScriptEditor product={selected} ownerId={user.id} draft={draft} onChange={update} />
                </StudioSection>
                <StudioSection step={6} title={tr("Video settings")}>
                  <VideoSettings draft={draft} onChange={update} />
                </StudioSection>
              </>
            )}
          </div>
          <div className="min-w-0">
            <div className="space-y-3 xl:sticky xl:top-24">
              <PreviewPanel product={selected} creators={creators} script={text} draft={draft} capabilities={caps} issues={issues} job={job} videoUrl={videoUrl} generating={generating} onGenerate={generate} onRetry={retry} />
              {selected && <Button variant="outline" className="w-full" onClick={() => void saveDraft()} disabled={generating}><Save /> {tr("Save draft")}</Button>}
              <p role="status" className="text-xs text-muted">{draftId ? autosaved || tr("Draft saved. Changes save automatically.") : ""}</p>
              {formError && <p role="alert" className="rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(formError)}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function UgcStudio() {
  return <Suspense fallback={<Skeleton className="h-96" />}><Studio /></Suspense>;
}