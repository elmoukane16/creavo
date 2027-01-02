"use client";

import * as React from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { marginOf, offerPrice, percentPrice, reductionOf, switchMode, type Pricing, type Rule } from "@/lib/pricing/engine";
import { cn } from "@/lib/utils";

const STEPS = Array.from({ length: 20 }, (_, i) => (i + 1) * 5);
const percentText = (n: number, comma: boolean) => `${comma ? String(n).replace(".", ",") : n} %`;

/** One price, set by percentage or by hand. The result shows at once, and switching keeps the last amount. */
export function RuleCard({ title, normal, rule, rounding, currency, money, comma, onChange, onRemove, signed, free, selected, children }: {
  title: string; /** What it costs without this rule. */ normal: number; rule: Rule; rounding: number; currency: string; money: (n: number) => string; /** French writes 12,5. */ comma: boolean;
  onChange: (r: Rule) => void; onRemove?: () => void; /** Percentages may also raise the price, for a variant. */ signed?: boolean; /** 100 % is possible, once confirmed. */ free?: boolean; selected?: boolean; children?: React.ReactNode;
}) {
  const tr = useT();
  const [open, setOpen] = React.useState(false);
  const [gift, setGift] = React.useState(false);
  const [sign, setSign] = React.useState<1 | -1>(rule.mode === "percent" && rule.percent < 0 ? -1 : 1);
  const price = rule.mode === "manual" ? rule.price : signed ? percentPrice(normal, rule.percent, rounding, currency) : offerPrice(rule, normal, normal, rounding, currency);
  const reduction = reductionOf(price, normal), difference = Math.round((normal - price) * 100) / 100;
  const shown = rule.mode === "percent" ? rule.percent : 0;
  const pick = (n: number) => {
    if (n === 100 && !signed) { if (free) setGift(true); return; }
    onChange({ mode: "percent", percent: signed ? n * sign : n });
    setOpen(false);
  };
  return (
    <li className={cn("rounded-card border bg-surface p-4 sm:p-5", selected ? "border-accent" : "border-line")}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <span className="flex items-center gap-1 text-sm text-muted">{tr("Normal price: {x}", { x: money(normal) })}{onRemove && <Button type="button" variant="ghost" size="sm" aria-label={tr("Remove {x}", { x: title })} onClick={onRemove}><X /></Button>}</span>
      </div>
      <div role="radiogroup" aria-label={title} className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-field p-1">
        {(["percent", "manual"] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={rule.mode === m} onClick={() => onChange(switchMode(rule, m, price, normal, signed, free ? 100 : 95))} className={cn("min-h-11 rounded-full text-sm font-medium", rule.mode === m ? "bg-ink text-paper" : "text-muted hover:text-ink")}>{m === "percent" ? tr("Percentage") : tr("Manual price")}</button>)}
      </div>
      <div className="mt-3 flex min-h-12 items-center justify-between gap-4 border-b border-line pb-3">
        {rule.mode === "percent" ? <><span className="text-sm">{signed ? tr("Compared with the product") : tr("Reduction")}</span><button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="min-h-11 min-w-20 rounded-field bg-accent px-4 font-semibold text-on-accent">{signed && shown > 0 ? "+" : ""}{percentText(shown, comma)}</button></>
          : <><label htmlFor={`m-${title}`} className="text-sm">{signed ? tr("Price of the variant") : tr("Price of the offer")}</label><PriceInput id={`m-${title}`} value={rule.price} onChange={(n) => onChange({ mode: "manual", price: n })} /></>}
      </div>
      <p className="mt-3 flex items-baseline justify-between gap-4">
        <span className={cn("text-sm", difference < 0 && !signed ? "text-danger" : "text-success")}>{rule.mode === "manual" && !signed ? (difference < 0 ? tr("Dearer than the normal price") : tr("Reduction worked out for you")) : difference > 0 ? tr("The buyer pays {x} less", { x: money(difference) }) : difference < 0 ? tr("The buyer pays {x} more", { x: money(-difference) }) : tr("Same price as the product")}</span>
        <strong className="whitespace-nowrap text-xl">{rule.mode === "manual" && !signed ? percentText(reduction, comma) : price === 0 ? tr("Free") : money(price)}</strong>
      </p>
      {children}
      <Dialog open={open} sheet title={signed ? tr("Price of {x}", { x: title }) : tr("Reduction for {x}", { x: title })} onClose={() => setOpen(false)}>
        {signed && <div className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-field p-1">{([1, -1] as const).map((s) => <button key={s} type="button" aria-pressed={sign === s} onClick={() => setSign(s)} className={cn("min-h-11 rounded-full text-sm font-medium", sign === s ? "bg-ink text-paper" : "text-muted")}>{s > 0 ? tr("Dearer") : tr("Cheaper")}</button>)}</div>}
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((n) => { const off = n === 100 && (signed ? sign < 0 : !free); return <button key={n} type="button" disabled={off} aria-pressed={Math.abs(shown) === n} onClick={() => pick(n)} className={cn("min-h-12 rounded-field font-medium disabled:opacity-40", Math.abs(shown) === n ? "bg-accent text-on-accent" : "bg-cream hover:brightness-110")}>{percentText(n, comma)}</button>; })}
        </div>
        {!signed && !free && <p className="mt-3 text-sm text-muted">{tr("100 % is not possible here: a whole order cannot be free.")}</p>}
        <p className="mt-4 flex items-baseline justify-between gap-4"><span className="text-sm text-muted">{money(normal)} {signed && shown > 0 ? "+" : "−"} {percentText(Math.abs(shown), comma)}</span><strong className="text-xl">{price === 0 ? tr("Free") : money(price)}</strong></p>
      </Dialog>
      <ConfirmDialog open={gift} title={tr("Give {x} for free?", { x: title })} description={tr("The buyer pays nothing for it. You give up {x} each time, plus what the product cost you.", { x: money(normal) })} confirmLabel="Yes, give it" onCancel={() => setGift(false)} onConfirm={() => { onChange({ mode: "percent", percent: 100 }); setGift(false); setOpen(false); }} />
    </li>
  );
}

/** Keeps what is typed, so "21 000" is not rewritten under the cursor. */
export function PriceInput({ id, value, onChange, placeholder }: { id: string; value: number | null | undefined; onChange: (n: number) => void; placeholder?: string }) {
  const [text, setText] = React.useState(value ? String(value) : "");
  const number = (t: string) => { const n = Number(t.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".")); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };
  React.useEffect(() => { setText((t) => (number(t) === (value ?? 0) ? t : value ? String(value) : "")); }, [value]);
  return <Input id={id} inputMode="decimal" value={text} placeholder={placeholder} onChange={(e) => { setText(e.target.value); onChange(number(e.target.value)); }} className="h-11 w-36 text-right text-base font-semibold sm:text-base" />;
}

export function Margin({ title, paid, pieces, pricing, money }: { title: string; paid: number; pieces: number; pricing: Pricing; money: (n: number) => string }) {
  const tr = useT();
  const m = marginOf(paid, pieces, pricing);
  if (!m) return null;
  const row = "flex justify-between gap-4 text-sm";
  return (
    <div className={cn("rounded-card border bg-surface p-4 sm:p-5", m.left < 0 ? "border-danger" : "border-line")}>
      <h3 className="font-semibold">{tr("Your margin, {x}", { x: title })}</h3>
      <dl className="mt-2 space-y-1.5">
        <div className={row}><dt>{tr("The buyer pays")}</dt><dd className="tabular-nums">{money(paid)}</dd></div>
        <div className={row}><dt>{tr("Purchase, pieces: {n}", { n: pieces })}</dt><dd className="tabular-nums">{money(m.goods)}</dd></div>
        <div className={row}><dt>{tr("Delivery and ads")}</dt><dd className="tabular-nums">{money(m.other)}</dd></div>
        <div className={cn("flex justify-between gap-4 border-t border-line pt-2 font-semibold", m.left < 0 ? "text-danger" : "text-success")}><dt>{m.left < 0 ? tr("You lose") : tr("You keep")}</dt><dd className="tabular-nums">{money(Math.abs(m.left))}</dd></div>
      </dl>
    </div>
  );
}
