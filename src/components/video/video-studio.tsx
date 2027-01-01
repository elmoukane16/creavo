"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Check, CheckCircle2, Circle, Loader2, Save, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { SegmentedFilter } from "@/components/ui/tabs";
import { useUser } from "@/components/providers/user-provider";
import { ChoiceChips } from "@/components/ugc/choice-chips";
import { ProductPanel } from "@/components/ugc/product-panel";
import { StudioSection } from "@/components/ugc/studio-section";
import { useSelectedProduct } from "@/components/ugc/use-selected-product";
import { WorkflowSteps } from "@/components/ugc/workflow-steps";
import { assetRepository } from "@/lib/assets";
import type { GeneratedAsset } from "@/lib/assets/types";
import type { Product } from "@/lib/products/types";
import { ugcRepository } from "@/lib/ugc";
import { aspectRatios } from "@/lib/ugc/options";
import { useAutosave } from "@/lib/use-autosave";
import type { VideoGenerationJob } from "@/lib/ugc/types";
import { concepts, motions, musicMoods, videoDurations, visualStyles } from "@/lib/video/options";
import { videoRepository } from "@/lib/video/repository";
import { refreshVideoJob, submitVideo } from "@/lib/video/service";
import { retime, storyboardFor } from "@/lib/video/storyboard";
import type { MotionId, Scene, VideoProject, VideoSettingsValues } from "@/lib/video/types";
import { cn } from "@/lib/utils";
import { AnimaticPreview } from "./animatic-preview";
import { StoryboardEditor } from "./storyboard-editor";
import { VideoProjectLibrary, videoStatus } from "./video-project-library";

interface Draft extends VideoSettingsValues {
  projectId: string | null;
  productId: string | null;
  title: string;
  imageIds: string[];
  scenes: Scene[];
  notes: string;
  /** True once the user changed the storyboard, so switching concept no longer overwrites it. */
  edited: boolean;
}

const defaults: VideoSettingsValues = { concept: "showcase", aspectRatio: "9:16", durationSec: 15, visualStyle: "Minimal", motion: "zoom-in", music: "None", captions: true };
const blank: Draft = { ...defaults, projectId: null, productId: null, title: "", imageIds: [], scenes: [], notes: "", edited: false };

function freshDraft(product: Product, keep: VideoSettingsValues): Draft {
  const imageIds = product.images.map((i) => i.id);
  return {
    ...blank, concept: keep.concept, aspectRatio: keep.aspectRatio, durationSec: keep.durationSec, visualStyle: keep.visualStyle, motion: keep.motion, music: keep.music, captions: keep.captions,
    productId: product.id, title: `${product.name} video`, imageIds, scenes: storyboardFor(product, keep.concept, imageIds, keep.durationSec),
  };
}

function Studio() {
  const tr = useT();
  const user = useUser();
  const { products, error, loading, selected, linkedProductMissing, select } = useSelectedProduct();
  const [tab, setTab] = React.useState<"create" | "library">("create");
  const [draft, setDraft] = React.useState<Draft>(blank);
  const [projects, setProjects] = React.useState<VideoProject[]>([]);
  const [jobs, setJobs] = React.useState<VideoGenerationJob[]>([]);
  const [assets, setAssets] = React.useState<GeneratedAsset[]>([]);
  const [busy, setBusy] = React.useState<"save" | "generate" | null>(null);
  const [message, setMessage] = React.useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      const [p, j, a] = await Promise.all([videoRepository.list(user.id), ugcRepository.listJobs(user.id), assetRepository.list()]);
      setProjects(p); setJobs(j); setAssets(a);
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Could not load your video projects." });
    }
  }, [user.id]);
  React.useEffect(() => { void refresh(); }, [refresh]);

  // Poll only jobs a real provider accepted (none in development mode).
  React.useEffect(() => {
    const pending = jobs.filter((j) => j.externalId && (j.status === "queued" || j.status === "processing") && projects.some((p) => p.id === j.projectId));
    if (!pending.length) return;
    const t = setInterval(async () => {
      for (const job of pending) await refreshVideoJob(job, projects.find((p) => p.id === job.projectId)!);
      await refresh();
    }, 6000);
    return () => clearInterval(t);
  }, [jobs, projects, refresh]);

  React.useEffect(() => {
    if (!selected) return;
    setDraft((d) => (d.productId === selected.id ? d : freshDraft(selected, d)));
    setMessage(null);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = selected && draft.productId === selected.id;
  const images = ready ? selected.images.filter((i) => draft.imageIds.includes(i.id)) : [];
  const job = jobs.find((j) => j.projectId === draft.projectId);
  const patch = (p: Partial<Draft>) => { setDraft((d) => ({ ...d, ...p })); setMessage(null); };

  function changeConcept(concept: Draft["concept"]) {
    if (!selected) return;
    patch(draft.edited ? { concept } : { concept, scenes: storyboardFor(selected, concept, draft.imageIds, draft.durationSec) });
  }
  function toggleImage(id: string) {
    const imageIds = draft.imageIds.includes(id) ? draft.imageIds.filter((x) => x !== id) : [...draft.imageIds, id];
    patch({ imageIds, scenes: draft.scenes.map((s, i) => (s.imageId && imageIds.includes(s.imageId) ? s : { ...s, imageId: imageIds.length ? imageIds[i % imageIds.length] : null })) });
  }

  const issues: string[] = [];
  if (!selected) issues.push("Select a product");
  else if (!selected.images.length) issues.push("Add at least one image to this product");
  else if (!draft.imageIds.length) issues.push("Select at least one image");
  if (!draft.scenes.some((s) => s.caption.trim())) issues.push("Write at least one caption");

  async function persist(): Promise<VideoProject> {
    const now = new Date().toISOString();
    const existing = projects.find((p) => p.id === draft.projectId);
    const project: VideoProject = {
      id: draft.projectId ?? crypto.randomUUID(), ownerId: user.id, productId: selected!.id, title: draft.title.trim() || `${selected!.name} video`,
      imageIds: draft.imageIds, scenes: draft.scenes, notes: draft.notes, concept: draft.concept, aspectRatio: draft.aspectRatio, durationSec: draft.durationSec,
      visualStyle: draft.visualStyle, motion: draft.motion, music: draft.music, captions: draft.captions,
      status: existing?.status ?? "draft", createdAt: existing?.createdAt ?? now, updatedAt: now,
    };
    await videoRepository.save(project);
    setDraft((d) => ({ ...d, projectId: project.id }));
    return project;
  }

  const autosaved = useAutosave(ready ? draft.projectId : null, JSON.stringify(draft), async () => { await persist(); await refresh(); });

  async function act(kind: "save" | "generate") {
    if (!selected) return;
    setBusy(kind); setMessage(null);
    try {
      const project = await persist();
      if (kind === "generate") await submitVideo(project, selected, job);
      else setMessage({ kind: "ok", text: "Draft saved to your video library." });
      await refresh();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Could not save the project." });
    } finally { setBusy(null); }
  }

  function open(p: VideoProject) {
    setDraft({ ...p, projectId: p.id, edited: true });
    setMessage(null);
    select(p.productId);
    setTab("create");
  }

  return (
    <>
      <div className="mb-6">
        <SegmentedFilter value={tab} onChange={setTab} options={[{ value: "create", label: "Create video" }, { value: "library", label: `Video library (${projects.length})` }]} />
      </div>

      {tab === "library" ? (
        <VideoProjectLibrary ownerId={user.id} projects={projects} jobs={jobs} assets={assets} products={products ?? []} onOpen={open} onChanged={refresh} onCreate={() => setTab("create")} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <WorkflowSteps steps={[
              { id: "step-1", label: "Product", done: Boolean(selected) },
              { id: "step-2", label: "Images", done: images.length > 0 },
              { id: "step-3", label: "Concept", done: Boolean(ready) },
              { id: "step-4", label: "Format", done: Boolean(ready) },
              { id: "step-5", label: "Storyboard", done: draft.scenes.some((s) => s.caption.trim()) },
            ]} />
            <StudioSection step={1} title={tr("Product")} description={tr("Every video is linked to a saved product.")}>
              <ProductPanel products={products} selected={selected} loading={loading} error={error} linkedProductMissing={linkedProductMissing} onSelect={select} />
            </StudioSection>
            {ready && (
              <>
                <StudioSection step={2} title={tr("Source images")} description={tr("Choose the product photos to use.")}>
                  {selected.images.length === 0 ? (
                    <div className="rounded-field bg-cream/60 p-4 text-sm">
                      <p>{tr("This product has no images yet, so a video cannot be generated.")}</p>
                      <Button asChild size="sm" variant="outline" className="mt-3"><Link href={`/products/${selected.id}/edit`}>{tr("Add images")}</Link></Button>
                    </div>
                  ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-3">
                      {selected.images.map((img, i) => {
                        const on = draft.imageIds.includes(img.id);
                        return (
                          <li key={img.id}>
                            <button type="button" aria-pressed={on} aria-label={tr("Image {x}", { x: i + 1 })} onClick={() => toggleImage(img.id)} className={cn("relative block w-full overflow-hidden rounded-field border-2", on ? "border-accent" : "border-transparent opacity-50")}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={img.url} alt="" className="aspect-square w-full object-cover" />
                              {on && <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-ink text-paper"><Check className="size-3" /></span>}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </StudioSection>
                <StudioSection step={3} title={tr("Video concept")}>
                  <div role="radiogroup" aria-label={tr("Video concept")} className="grid gap-3 sm:grid-cols-2">
                    {concepts.map((c) => (
                      <button key={c.id} type="button" role="radio" aria-checked={draft.concept === c.id} onClick={() => changeConcept(c.id)}
                        className={cn("rounded-card border p-4 text-left transition-colors", draft.concept === c.id ? "border-accent ring-1 ring-accent" : "border-line hover:border-field-line")}>
                        <span className="block text-sm font-medium">{tr(c.label)}</span><span className="mt-1 block text-xs text-muted">{tr(c.description)}</span>
                      </button>
                    ))}
                  </div>
                </StudioSection>
                <StudioSection step={4} title={tr("Format and motion")}>
                  <div className="space-y-5">
                    <div><p className="mb-1.5 text-sm font-medium">{tr("Aspect ratio")}</p>
                      <ChoiceChips label={tr("Aspect ratio")} value={draft.aspectRatio} onChange={(aspectRatio) => patch({ aspectRatio })} options={aspectRatios.map((a) => ({ value: a.value, label: a.label, hint: a.hint }))} /></div>
                    <div><p className="mb-1.5 text-sm font-medium">{tr("Duration")}</p>
                      <ChoiceChips label={tr("Duration")} value={draft.durationSec} onChange={(durationSec) => patch({ durationSec, scenes: retime(draft.scenes, durationSec) })} options={videoDurations.map((d) => ({ value: d, label: `${d}s` }))} /></div>
                    <div><p className="mb-1.5 text-sm font-medium">{tr("Visual style")}</p>
                      <ChoiceChips label={tr("Visual style")} value={draft.visualStyle} onChange={(visualStyle) => patch({ visualStyle })} options={visualStyles.map((v) => ({ value: v, label: v }))} /></div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div><label htmlFor="motion" className="mb-1.5 block text-sm font-medium">{tr("Camera motion")}</label>
                        <Select id="motion" value={draft.motion} onChange={(e) => patch({ motion: e.target.value as MotionId })}>{motions.map((m) => <option key={m.id} value={m.id}>{tr(m.label)}</option>)}</Select></div>
                      <div><label htmlFor="music" className="mb-1.5 block text-sm font-medium">{tr("Music mood")}</label>
                        <Select id="music" value={draft.music} onChange={(e) => patch({ music: e.target.value })}>{musicMoods.map((m) => <option key={m} value={m}>{tr(m)}</option>)}</Select></div>
                    </div>
                    <div className="flex items-center justify-between rounded-field border border-line px-4 py-3">
                      <div><p className="text-sm font-medium">{tr("Captions")}</p><p className="text-xs text-muted">{tr("Show scene captions on the video")}</p></div>
                      <Switch checked={draft.captions} onChange={(e) => patch({ captions: e.target.checked })} aria-label={tr("Captions")} />
                    </div>
                  </div>
                </StudioSection>
                <StudioSection step={5} title={tr("Storyboard")} description={tr("Edit, reorder and time your scenes.")}>
                  <StoryboardEditor scenes={draft.scenes} images={images} total={draft.durationSec}
                    onChange={(scenes) => patch({ scenes, edited: true })}
                    onRebuild={() => patch({ scenes: storyboardFor(selected, draft.concept, draft.imageIds, draft.durationSec), edited: false })} />
                  <label htmlFor="notes" className="mb-1.5 mt-5 block text-sm font-medium">{tr("Direction notes")} <span className="font-normal text-muted">{tr("(optional)")}</span></label>
                  <Textarea id="notes" value={draft.notes} onChange={(e) => patch({ notes: e.target.value })} placeholder={tr("Soft morning light, wooden table…")} />
                </StudioSection>
              </>
            )}
          </div>

          <div className="min-w-0">
            <Card className="p-5 xl:sticky xl:top-24">
              <h2 className="mb-4 text-sm font-semibold">{tr("Storyboard preview")}</h2>
              <AnimaticPreview scenes={ready ? draft.scenes : []} images={images} ratio={draft.aspectRatio} motion={draft.motion} captions={draft.captions} />
              <label htmlFor="title" className="mb-1.5 mt-5 block text-sm font-medium">{tr("Project name")}</label>
              <Input id="title" value={draft.title} maxLength={80} onChange={(e) => patch({ title: e.target.value })} />
              <p role="status" className="mt-4 rounded-field bg-accent-soft p-3 text-xs text-accent-ink">{tr("Development mode: no video provider is connected. You can build and save projects, but no video will be produced.")}</p>
              {issues.length > 0 && (
                <ul className="mt-4 space-y-1.5 text-sm" aria-label={tr("Before you can generate")}>
                  {issues.map((i) => <li key={i} className="flex items-start gap-2 text-muted"><Circle className="mt-1 size-3 shrink-0" />{tr(i)}</li>)}
                </ul>
              )}
              <p role="status" className="mt-2 text-xs text-muted">{draft.projectId ? autosaved || tr("Changes to this project save automatically.") : ""}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="outline" size="lg" onClick={() => void act("save")} disabled={!ready || busy !== null}>{busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} {tr("Save draft")}</Button>
                <Button variant="accent" size="lg" className="flex-1" onClick={() => void act("generate")} disabled={!ready || issues.length > 0 || busy !== null}>
                  {busy === "generate" ? <Loader2 className="animate-spin" /> : <Sparkles />} {tr("Generate video")}
                </Button>
              </div>
              {message && (
                <p role={message.kind === "error" ? "alert" : "status"} className={cn("mt-4 flex items-start gap-2 rounded-field p-3 text-sm", message.kind === "ok" ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
                  {message.kind === "ok" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}{tr(message.text)}
                </p>
              )}
              {job && (
                <p role="status" className="mt-4 rounded-field border border-line p-3 text-sm"><strong className="font-medium">{videoStatus(job)}.</strong> {tr(job.error) ?? tr("Saved in your video library.")} <span className="text-xs text-muted">{tr("Attempt {attempts}.", { attempts: job.attempts })}</span></p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

export function VideoStudio() {
  return <React.Suspense fallback={<Skeleton className="h-96" />}><Studio /></React.Suspense>;
}