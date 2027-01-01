"use client";

import * as React from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Select } from "@/components/ui/input";
import { phoneCountries, toInternational } from "@/lib/crm/phone";
import { whatsappLink } from "@/lib/crm/summary";
import { useCrm } from "./use-crm";

const KEY = "storavid-phone-country";
const remembered = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };

/** Opens the chat directly when the number has its country code; otherwise asks for the country first, and shows the result. */
export function WhatsAppButton({ phone, className }: { phone: string; className?: string }) {
  const { t, language } = useCrm();
  const [asking, setAsking] = React.useState(false);
  const [country, setCountry] = React.useState("");
  const close = React.useCallback(() => setAsking(false), []);
  const direct = whatsappLink(phone);
  if (direct) return <Button asChild variant="outline" className={className}><a href={direct} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a></Button>;

  const full = country ? toInternational(phone, country) : null;
  return (
    <>
      <Button type="button" variant="outline" className={className} onClick={() => { setCountry(remembered()); setAsking(true); }}><MessageCircle /> WhatsApp</Button>
      <Dialog sheet open={asking} title={t.whatsapp.title} onClose={close} closeLabel={t.form.close}>
        <p className="mb-4 text-sm text-muted">{t.whatsapp.choose} ({phone})</p>
        <FormField id="wa-country" label={t.whatsapp.country}>
          <Select id="wa-country" value={country} onChange={(e) => { setCountry(e.target.value); try { localStorage.setItem(KEY, e.target.value); } catch {} }}>
            <option value="">{t.whatsapp.select}</option>
            {phoneCountries(language === "fr" ? "fr-FR" : "en-US").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </FormField>
        {country && <p role="status" className="mt-3 text-sm font-medium">{full ? t.whatsapp.will(full) : t.whatsapp.bad}</p>}
        {full && <Button asChild size="lg" className="mt-4 h-12 w-full"><a href={whatsappLink(full)!} target="_blank" rel="noopener noreferrer" onClick={close}><MessageCircle /> {t.whatsapp.open}</a></Button>}
      </Dialog>
    </>
  );
}
