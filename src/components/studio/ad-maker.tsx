"use client";

import * as React from "react";
import Link from "next/link";
import { Download, ImageIcon, Images, Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AD_FORMATS, AD_LAYOUTS, drawAd, type AdLayout } from "@/lib/ads/render";
import { uploadMedia } from "@/lib/media/repository";
import { useProducts } from "@/lib/products/use-products";
import type { Product } from "@/lib/products/types";
import { supabaseEnabled } from "@/lib/supabase/env";
import { formatPrice } from "@/lib/storefront/price";

const COLORS = [
  { value: "#c2410c", label: "Orange" }, { value: "#b91c1c", label: "Red" }, { value: "#15803d", label: "Green" },
  { value: "#1d4ed8", label: "Blue" }, { value: "#1c1c1c", label: "Black" },
];
const DELIVERY = { fr: "Paiement à la livraison", en: "Pay on delivery" };
const isFrench = (product: Product) => /^(fr|french|français)/i.test(product.targetLanguage);

/** Ads made in the browser from the product's own photos. Free, and nothing leaves the device. */
export function AdMaker() {
  const tr = useT();
  const { products, error, refresh } = useProducts();
  if (error) return <Card className="p-6 text-sm"><p className="mb-3">{tr(error)}</p><Button variant="outline" onClick={() => void refresh()}>{tr("Try again")}</Button></Card>;
  if (!products) return <Skeleton className="h-64" />;
  const withPhotos = products.filter((p) => p.images.length > 0);
  if (withPhotos.length === 0) {
    return (
      <Card><EmptyState icon={ImageIcon} title={tr("Add a product with a photo first")} description={tr("The ad is made from your own product photos.")}><Button asChild><Link href="/products/new">{tr("Add product")}</Link></Button></EmptyState></Card>
    );
  }
  return <Editor products={withPhotos} />;
}

function Editor({ products }: { products: Product[] }) {
  const tr = useT();
  const [productId, setProductId] = React.useState(products[0].id);
  const product = products.find((p) => p.id === productId) ?? products[0];
  const french = isFrench(product);
  const [layout, setLayout] = React.useState<AdLayout>("offer");
  const [formatId, setFormatId] = React.useState<string>("portrait");
  const [accent, setAccent] = React.useState(COLORS[0].value);
  const [showPrice, setShowPrice] = React.useState(true);
  const [picked, setPicked] = React.useState<[number, number]>([0, 1]);
  // Typed words are kept per product; until then the product's name and language give the starting text.
  const [typed, setTyped] = React.useState<{ id: string; top?: string; bottom?: string; delivery?: string }>({ id: "" });
  const own = typed.id === product.id ? typed : { id: product.id } as typeof typed;
  const top = own.top ?? (layout === "offer" ? product.name : layout === "compare" ? (french ? "Avant" : "Before") : "");
  const bottom = own.bottom ?? (layout === "compare" ? (french ? "Après" : "After") : "");
  const delivery = own.delivery ?? DELIVERY[french ? "fr" : "en"];
  const type = (patch: { top?: string; bottom?: string; delivery?: string }) => setTyped({ ...own, ...patch });

  const spec = AD_LAYOUTS.find((l) => l.id === layout)!;
  const format = AD_FORMATS.find((f) => f.id === formatId) ?? AD_FORMATS[0];
  const needed = layout === "compare" ? 2 : 1;
  const sources = Array.from({ length: needed }, (_, i) => product.images[picked[i]]?.url ?? product.images[0].url).join("\n");

  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [photos, setPhotos] = React.useState<ImageBitmap[] | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState<"busy" | { text: string } | null>(null);

  React.useEffect(() => {
    let live = true;
    setPhotos(null);
    setProblem(null);
    // Read as data first: a photo drawn straight from another address would block the download.
    Promise.all(sources.split("\n").map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      return createImageBitmap(await response.blob());
    }))
      .then((loaded) => live && setPhotos(loaded))
      .catch(() => live && setProblem("The photo could not be loaded. Reload the page and try again."));
    return () => { live = false; };
  }, [sources]);

  React.useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !photos) return;
    setSaving((now) => (now === "busy" ? now : null)); // the ad has changed since it was saved
    drawAd(ctx, format, photos, {
      layout, top, bottom, delivery, accent,
      price: showPrice && product.price > 0 ? formatPrice(product.price, product.currency, french ? "fr" : "en") : "",
    });
  }, [photos, format, layout, top, bottom, delivery, accent, showPrice, product, french]);

  const fileName = `${product.slug}-${layout}-${format.width}x${format.height}.png`;
  async function keep() {
    setSaving("busy");
    setProblem(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) => { if (canvas.current) canvas.current.toBlob(resolve, "image/png"); else resolve(null); });
      if (!blob) throw new Error("The image could not be saved.");
      const { duplicate } = await uploadMedia(new File([blob], fileName, { type: "image/png" }), { origin: "image-ad", productId: product.id });
      setSaving({ text: duplicate ? "This ad is already in your media library." : "Saved to your media library." });
    } catch (e) {
      setSaving(null);
      setProblem(e instanceof Error ? e.message : "The image could not be saved.");
    }
  }

  function download() {
    canvas.current?.toBlob((blob) => {
      if (!blob) return setProblem("The image could not be saved.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  const choose = (id: string, label: string, value: string, onChange: (v: string) => void, options: { value: string; label: string }[]) => (
    <FormField id={id} label={label}>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{tr(o.label)}</option>)}
      </Select>
    </FormField>
  );
  const text = (id: string, label: string, value: string, onChange: (v: string) => void, max: number) => (
    <FormField id={id} label={label}>
      <Input id={id} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
  const photoOptions = product.images.map((img, i) => ({ value: String(i), label: `Photo ${i + 1}` }));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        {choose("ad-product", "Product", product.id, (v) => { setProductId(v); setPicked([0, 1]); }, products.map((p) => ({ value: p.id, label: p.name })))}
        {choose("ad-layout", "Layout", layout, (v) => { setLayout(v as AdLayout); setTyped({ id: product.id, delivery: own.delivery }); }, AD_LAYOUTS.map((l) => ({ value: l.id, label: l.label })))}
        {choose("ad-format", "Size", format.id, setFormatId, AD_FORMATS.map((f) => ({ value: f.id, label: f.label })))}
        {choose("ad-color", "Colour", accent, setAccent, COLORS)}
        {choose("ad-photo", needed === 2 ? "First photo" : "Photo", String(picked[0]), (v) => setPicked([Number(v), picked[1]]), photoOptions)}
        {needed === 2 && choose("ad-photo2", "Second photo", String(picked[1]), (v) => setPicked([picked[0], Number(v)]), photoOptions)}
        {text("ad-top", spec.top, top, (v) => type({ top: v }), 90)}
        {spec.bottom && text("ad-bottom", spec.bottom, bottom, (v) => type({ bottom: v }), 90)}
        {text("ad-delivery", "Delivery line", delivery, (v) => type({ delivery: v }), 60)}
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} /> {tr("Show the price")}</label>
        {layout === "compare" && <p className="text-xs text-muted sm:col-span-2">{tr("Use only real photos of your own product and results. Ad platforms reject misleading before and after pictures.")}</p>}
      </Card>
      <Card className="p-4">
        {problem && <p role="alert" className="mb-3 text-sm text-danger">{tr(problem)}</p>}
        <canvas ref={canvas} width={format.width} height={format.height} role="img" aria-label={tr("Ad preview")} className="mx-auto block max-h-[70dvh] w-auto max-w-full rounded-field border border-line" />
        <Button className="mt-3 w-full" disabled={!photos} onClick={download}><Download /> {tr("Download PNG")}</Button>
        {supabaseEnabled && <Button variant="outline" className="mt-2 w-full" disabled={!photos || saving === "busy"} onClick={() => void keep()}>{saving === "busy" ? <Loader2 className="animate-spin" /> : <Images />} {tr("Save to media library")}</Button>}
        {saving && saving !== "busy" && <p role="status" className="mt-2 text-center text-sm text-muted">{tr(saving.text)} <Link href="/media" className="text-ink underline underline-offset-4">{tr("Open it")}</Link></p>}
      </Card>
    </div>
  );
}
