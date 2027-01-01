"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { crmError } from "@/lib/crm/labels";
import { addCustomer } from "@/lib/crm/repository";
import { parseTags, phoneKey } from "@/lib/crm/summary";
import { useCrm } from "./use-crm";

const EMPTY = { name: "", phone: "", email: "", city: "", address: "", tags: "" };

export function AddCustomer({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  const { t, language } = useCrm();
  const [form, setForm] = React.useState(EMPTY);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const close = React.useCallback(() => { setForm(EMPTY); setError(null); onClose(); }, [onClose]);
  const field = (key: keyof typeof EMPTY, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <FormField id={`customer-${key}`} label={t.form[key]} required={key === "name" || key === "phone"}>
      <Input id={`customer-${key}`} maxLength={max} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} />
    </FormField>
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!form.name.trim() || phoneKey(form.phone).length < 6) return setError(t.form.missing);
    setBusy(true);
    setError(null);
    try {
      await addCustomer({ name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), city: form.city.trim(), address: form.address.trim(), tags: parseTags(form.tags) });
      setForm(EMPTY);
      onAdded();
    } catch (e) {
      setError(crmError(e, language));
    } finally { setBusy(false); }
  }

  return (
    <Dialog sheet open={open} title={t.form.title} onClose={close} closeLabel={t.form.close}>
      <form onSubmit={(e) => void submit(e)} className="grid gap-4 sm:grid-cols-2" noValidate>
        {field("name", 120, { autoComplete: "off" })}
        {field("phone", 40, { type: "tel", inputMode: "tel", placeholder: "+221…", autoComplete: "off" })}
        {field("email", 200, { type: "email", autoComplete: "off" })}
        {field("city", 80)}
        {field("address", 300)}
        {field("tags", 300, { placeholder: "VIP" })}
        {error && <p role="alert" className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-ink sm:col-span-2">{error}</p>}
        <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex sm:justify-end">
          <Button type="button" variant="outline" className="max-sm:h-12" onClick={close}>{t.form.cancel}</Button>
          <Button type="submit" className="max-sm:h-12" disabled={busy}>{busy ? t.form.adding : t.add}</Button>
        </div>
      </form>
    </Dialog>
  );
}
