"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, ExternalLink, LayoutTemplate, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { CheckoutForm } from "@/components/storefront/checkout-form";
import { PageView } from "@/components/storefront/page-view";
import { LandingEditor, problemsOf } from "@/components/landing-editor/landing-editor";
import { useShopProduct } from "@/components/landing-editor/use-shop-product";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { listStores } from "@/lib/commerce/repository";
import { routineFrom } from "@/lib/landing/blocks";
import { removePublic } from "@/lib/shop/media";
import { copyOf, filesToRemove } from "@/lib/storefront/draft";
import { useList } from "@/lib/commerce/use-list";
import { useProduct } from "@/lib/products/use-products";
import { deletePage, getPage, listPages, savePage } from "@/lib/storefront/repository";
import { PAGE_LANGUAGES, PAGE_SECTIONS, type LandingPage, type PageLanguage } from "@/lib/storefront/types";

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const faqText = (faq: LandingPage["faq"]) => faq.map((f) => `${f.q} | ${f.a}`).join("\n");
const parseFaq = (text: string) => lines(text).flatMap((l) => {
  const [q, ...a] = l.split("|");
  return q.trim() && a.join("|").trim() ? [{ q: q.trim(), a: a.join("|").trim() }] : [];
});

export function PageEditor({ id }: { id: string }) {
  const [page, setPage] = React.useState<LandingPage | null | undefined>(undefined);
  const [error, setError] = React.useState("");
  /** An earlier page shown in the new design. Nothing is saved, and nothing changes online, until the merchant saves. */
  const [trying, setTrying] = React.useState(false);
  React.useEffect(() => { getPage(id).then(setPage, (e: Error) => { setError(e.message); setPage(null); }); }, [id]);
  if (page?.template || (page && trying)) return <NewPage key={page.id} start={page} onBack={page.template ? undefined : () => setTrying(false)} />;
  return <EarlierPage id={id} found={page} failed={error} onTry={(p) => { setPage(p); setTrying(true); }} />;
}

/** A page of blocks that sells at its shop's price. */
function NewPage({ start, onBack }: { start: LandingPage; onBack?: () => void }) {
  const tr = useT();
  const router = useRouter();
  const [page, setPage] = React.useState(start);
  const [saved, setSaved] = React.useState(start);
  const state = useShopProduct(page.productId, page.storeId);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [confirming, setConfirming] = React.useState(false);
  // An earlier page brings its own words; the rest comes from the product.
  React.useEffect(() => {
    if (page.template || state.loading || !state.product) return;
    setPage({ ...page, template: "routine", style: "pousse", blocks: routineFrom(state.product, page.language, page) });
  }, [page, state]);
  const change = (patch: Partial<LandingPage>) => { setPage((p) => ({ ...p, ...patch })); setNotice(""); };
  const dirty = JSON.stringify(page) !== JSON.stringify(saved);
  async function run(work: () => Promise<string | void>) { setBusy(true); setError(""); setNotice(""); try { setNotice((await work()) ?? ""); } catch (e) { setError(e instanceof Error ? e.message : "Could not save the page."); } finally { setBusy(false); } }
  const save = (status: LandingPage["status"], done: string) => run(async () => {
    const next: LandingPage = { ...page, status, title: page.title.trim(), slug: page.slug.trim(), publishedAt: status === "published" ? page.publishedAt ?? new Date().toISOString() : page.publishedAt };
    if (!next.title) throw new Error("Give the page a title.");
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(next.slug) || next.slug.length < 3) throw new Error("The address needs at least 3 characters: small letters, numbers and single hyphens.");
    const problem = status === "published" && problemsOf(next, state)[0];
    if (problem) throw new Error(problem);
    await savePage(next);
    setPage(next); setSaved(next);
    return done;
  });
  const published = saved.status === "published";
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/p/${saved.slug}`;
  return (
    <>
      <Link href="/landing-pages" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink pointer-coarse:min-h-11"><ArrowLeft className="size-4" /> {tr("All pages")}</Link>
      <PageHeader title={page.title || tr("Untitled page")} description={onBack && !saved.template ? tr("This is only a preview: your page online does not change until you save.") : published ? tr("Published: anyone with the link can order.") : tr("Draft: only you can see it.")} actions={<>
        <StatusBadge status={saved.status} />
        {onBack && !saved.template && <Button variant="outline" disabled={busy} onClick={onBack}>{tr("Keep the current design")}</Button>}
        <Button variant="outline" disabled={busy || !dirty || !page.template} onClick={() => void save(page.status, "Saved.")}>{tr("Save")}</Button>
        {published ? saved.template && <Button variant="outline" disabled={busy} onClick={() => void save("draft", "Unpublished.")}>{tr("Unpublish")}</Button> : <Button disabled={busy || !page.template} onClick={() => void save("published", "Published.")}>{tr("Publish")}</Button>}
      </>} />
      {error && <p role="alert" className="mb-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>}
      {notice && <p role="status" className="mb-4 rounded-field bg-cream p-3 text-sm">{tr(notice)}</p>}
      {published && <Card className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><p className="min-w-0 truncate text-sm font-medium">{link}</p><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(link).then(() => setNotice("Link copied."))}><Copy /> {tr("Copy link")}</Button><Button asChild variant="outline" size="sm"><a href={`/p/${saved.slug}`} target="_blank" rel="noreferrer"><ExternalLink /> {tr("Open")}</a></Button></div></Card>}
      <LandingEditor page={page} state={state} dirty={dirty} change={change} />
      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy || dirty} onClick={() => void run(async () => { const copy = copyOf(saved); await savePage(copy); router.push(`/landing-pages/${copy.id}`); })}><Copy /> {tr("Duplicate this page")}</Button>
        <Button variant="outline" disabled={busy} onClick={() => setConfirming(true)}><Trash2 /> {tr("Delete page")}</Button>
      </div>
      <ConfirmDialog open={confirming} title={tr("Delete this page?")} description={tr("The link stops working. Orders already received are kept.")} busy={busy} onConfirm={() => void run(async () => { const files = filesToRemove(saved, await listPages().catch(() => [saved])); await deletePage(page.id); await removePublic(files).catch(() => undefined); router.push("/landing-pages"); }).finally(() => setConfirming(false))} onCancel={() => setConfirming(false)} />
    </>
  );
}

function EarlierPage({ id, found, failed, onTry }: { id: string; found: LandingPage | null | undefined; failed: string; onTry: (p: LandingPage) => void }) {
  const tr = useT();
  const router = useRouter();
  const [page, setPage] = React.useState(found);
  // Kept as typed, so half-written lines are not reformatted under the cursor.
  const [benefits, setBenefits] = React.useState("");
  const [faq, setFaq] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [confirming, setConfirming] = React.useState(false);
  const { product } = useProduct(page?.productId);
  const { items: stores } = useList(listStores);

  React.useEffect(() => { setPage(found); if (found) { setBenefits(found.benefits.join("\n")); setFaq(faqText(found.faq)); } }, [found]);
  React.useEffect(() => setError(failed), [failed]);

  if (page === undefined) return <Skeleton className="h-96" />;
  if (page === null) {
    return <Card><EmptyState icon={LayoutTemplate} title={tr("Page not found")} description={tr(error) || tr("It may have been deleted.")}><Button asChild variant="outline"><Link href="/landing-pages">{tr("Back to pages")}</Link></Button></EmptyState></Card>;
  }

  const draft: LandingPage = { ...page, benefits: lines(benefits), faq: parseFaq(faq) };
  const change = (patch: Partial<LandingPage>) => { setPage({ ...page, ...patch }); setNotice(""); };

  async function save(status: LandingPage["status"], done: string) {
    const next: LandingPage = {
      ...draft, status, title: draft.title.trim(), slug: draft.slug.trim(),
      publishedAt: status === "published" ? draft.publishedAt ?? new Date().toISOString() : draft.publishedAt,
    };
    if (!next.title) return setError("Give the page a title.");
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(next.slug) || next.slug.length < 3) return setError("The address needs at least 3 characters: small letters, numbers and single hyphens.");
    if (!(next.price > 0)) return setError("Enter a price above zero.");
    if (status === "published" && !next.storeId) return setError("Choose a store before publishing, so its orders are filed under it. You can create one under My Stores.");
    if (next.compareAtPrice !== null && next.compareAtPrice <= next.price) return setError("The crossed-out price must be higher than the price, or empty.");
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await savePage(next);
      setPage(next);
      setNotice(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the page.");
    } finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    try {
      await deletePage(id);
      router.push("/landing-pages");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the page.");
      setConfirming(false);
      setBusy(false);
    }
  }

  const published = page.status === "published";
  const images = product?.images.map((i) => i.url).filter(Boolean) ?? [];

  return (
    <>
      <Link href="/landing-pages" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink pointer-coarse:min-h-11"><ArrowLeft className="size-4" /> {tr("All pages")}</Link>
      <PageHeader
        title={page.title || tr("Untitled page")}
        description={published ? tr("Published: anyone with the link can order.") : tr("Draft: only you can see it.")}
        actions={<>
          <StatusBadge status={page.status} />
          <Button variant="outline" disabled={busy} onClick={() => void save(page.status, "Saved.")}>{tr("Save")}</Button>
          {published
            ? <Button variant="outline" disabled={busy} onClick={() => void save("draft", "Unpublished.")}>{tr("Unpublish")}</Button>
            : <Button disabled={busy} onClick={() => void save("published", "Published.")}>{tr("Publish")}</Button>}
        </>}
      />

      {error && <p role="alert" className="mb-4 rounded-field bg-danger-soft p-3 text-sm text-danger">{tr(error)}</p>}
      {notice && <p role="status" className="mb-4 rounded-field bg-cream p-3 text-sm">{tr(notice)}</p>}
      {published && (
        <Card className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 truncate text-sm font-medium">{typeof window === "undefined" ? "" : window.location.origin}/p/{page.slug}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/p/${page.slug}`).then(() => setNotice("Link copied."))}><Copy /> {tr("Copy link")}</Button>
            <Button asChild variant="outline" size="sm"><a href={`/p/${page.slug}`} target="_blank" rel="noreferrer"><ExternalLink /> {tr("Open")}</a></Button>
          </div>
        </Card>
      )}

      <Card className="mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm">{tr("New design available, with your variants and offers. Look at it first: this page stays as it is until you decide.")}</p><Button variant="outline" size="sm" className="shrink-0" disabled={busy} onClick={() => onTry(draft)}>{tr("See the new design")}</Button></Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          <Card className="grid gap-4 p-5 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label htmlFor="title">{tr("Title")}</Label><Input id="title" maxLength={120} value={page.title} onChange={(e) => change({ title: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label htmlFor="headline">{tr("Subtitle")}</Label><Input id="headline" maxLength={200} value={page.headline} onChange={(e) => change({ headline: e.target.value })} placeholder={tr("One line under the title")} /></div>
            <div className="sm:col-span-2"><Label htmlFor="slug">{tr("Page address (after /p/)")}</Label><Input id="slug" maxLength={80} value={page.slug} onChange={(e) => change({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })} /></div>
            <div><Label htmlFor="price">{tr("Price ({currency})", { currency: page.currency })}</Label><Input id="price" type="number" min={0} step="0.01" value={page.price || ""} onChange={(e) => change({ price: Number(e.target.value) })} /></div>
            <div><Label htmlFor="compare">{tr("Crossed-out price")}</Label><Input id="compare" type="number" min={0} step="0.01" placeholder={tr("Optional")} value={page.compareAtPrice ?? ""} onChange={(e) => change({ compareAtPrice: e.target.value ? Number(e.target.value) : null })} /></div>
            <div><Label htmlFor="language">{tr("Page language")}</Label><Select id="language" value={page.language} onChange={(e) => change({ language: e.target.value as PageLanguage })}>{PAGE_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{tr(l.label)}</option>)}</Select></div>
            <div><Label htmlFor="store">{tr("Store")}</Label><Select id="store" value={page.storeId ?? ""} onChange={(e) => change({ storeId: e.target.value || null })}><option value="">{tr("Choose a store")}</option>{(stores ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>{!page.storeId && <p className="mt-1 text-xs text-muted">{tr("Needed to publish.")} {stores?.length === 0 && <Link href="/stores" className="underline">{tr("Create your store")}</Link>}</p>}</div>
            <div className="sm:col-span-2"><Label htmlFor="delivery">{tr("Delivery information")}</Label><Input id="delivery" maxLength={300} value={page.deliveryNote} onChange={(e) => change({ deliveryNote: e.target.value })} placeholder={tr("Areas and delays you can really offer")} /></div>
          </Card>

          <Card className="space-y-4 p-5">
            <div><Label htmlFor="benefits">{tr("Benefits (one per line)")}</Label><Textarea id="benefits" value={benefits} onChange={(e) => { setBenefits(e.target.value); setNotice(""); }} /></div>
            <div><Label htmlFor="description">{tr("Description")}</Label><Textarea id="description" maxLength={4000} value={page.description} onChange={(e) => change({ description: e.target.value })} /></div>
            <div><Label htmlFor="faq">{tr("Questions (one per line: question | answer)")}</Label><Textarea id="faq" value={faq} onChange={(e) => { setFaq(e.target.value); setNotice(""); }} /></div>
            <div><Label htmlFor="guarantee">{tr("Guarantee")}</Label><Textarea id="guarantee" maxLength={600} value={page.guarantee} onChange={(e) => change({ guarantee: e.target.value })} placeholder={tr("Leave empty unless you really offer one")} /></div>
          </Card>

          <Card className="space-y-1 p-5">
            <p className="mb-2 text-sm font-semibold">{tr("Sections shown")}</p>
            {PAGE_SECTIONS.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-1.5">
                <span className="text-sm">{tr(s.label)}</span>
                <Switch checked={page.sections.includes(s.id)} aria-label={tr("Show {label}", { label: tr(s.label) })} onChange={(e) => change({ sections: e.target.checked ? [...page.sections, s.id] : page.sections.filter((x) => x !== s.id) })} />
              </div>
            ))}
          </Card>

          <Button variant="outline" onClick={() => setConfirming(true)} disabled={busy}><Trash2 /> {tr("Delete page")}</Button>
        </div>

        <div>
          <h2 className="mb-3 text-sm font-semibold">{tr("Preview")}</h2>
          <div className="max-h-[80dvh] overflow-y-auto rounded-card border border-line">
            <PageView page={draft} images={images} storeName={stores?.find((s) => s.id === page.storeId)?.name}>
              <CheckoutForm slug={page.slug} price={page.price} currency={page.currency} language={page.language} preview />
            </PageView>
          </div>
        </div>
      </div>

      <ConfirmDialog open={confirming} title={tr("Delete this page?")} description={tr("The link stops working. Orders already received are kept.")} busy={busy} onConfirm={() => void remove()} onCancel={() => setConfirming(false)} />
    </>
  );
}
