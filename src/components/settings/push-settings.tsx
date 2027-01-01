"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { currentSubscription, disablePush, enablePush, pushSupport } from "@/lib/push/client";
import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { formatDate } from "@/lib/utils";

interface Device { id: string; endpoint: string; label: string; created_at: string }

export function PushSettings() {
  const tr = useT();
  const [support, setSupport] = React.useState<ReturnType<typeof pushSupport> | null>(null);
  const [devices, setDevices] = React.useState<Device[]>([]);
  const [here, setHere] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    setSupport(pushSupport());
    setHere((await currentSubscription())?.endpoint ?? "");
    if (!supabaseEnabled) return;
    const { data, error: failure } = await browserClient().from("push_subscriptions").select("id,endpoint,label,created_at").order("created_at");
    if (failure) setError("Could not load your devices.");
    else setDevices(data);
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await action());
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work.");
    }
    await load();
    setBusy(false);
  }

  const on = !!here && devices.some((d) => d.endpoint === here);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{tr("A notification on this device when a buyer orders, even with STORAVID closed. It shows the order number and amount only. The bell at the top of the screen works without this.")}</p>
      {support === "install-first" && <p className="text-sm">{tr("On iPhone or iPad: tap Share, then “Add to Home Screen”, open STORAVID from that icon and come back here.")}</p>}
      {support === "unsupported" && <p className="text-sm">{tr("This browser does not support web notifications.")}</p>}
      {support === "ok" && (
        <div className="flex flex-wrap gap-2">
          {on
            ? <Button variant="outline" disabled={busy} onClick={() => void run(async () => { await disablePush(); return "Turned off on this device."; })}>{tr("Turn off on this device")}</Button>
            : <Button disabled={busy} onClick={() => void run(async () => { await enablePush(); return "Turned on for this device."; })}>{tr("Turn on notifications")}</Button>}
          {devices.length > 0 && <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
            const res = await fetch("/api/push/test", { method: "POST" });
            if (!res.ok) throw new Error("Could not send a test.");
            const { sent, failed } = (await res.json()) as { sent: number; failed: number };
            return sent === 1 ? "Test sent to 1 device." : sent ? `Test sent to ${sent} devices.` : failed ? "The push service refused the test." : "No device could receive it.";
          })}>{tr("Send a test")}</Button>}
        </div>
      )}
      {message && <p role="status" className="text-sm">{tr(message)}</p>}
      {error && <p role="alert" className="text-sm text-danger">{tr(error)}</p>}
      {devices.length > 0 && (
        <ul className="divide-y divide-line">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-4 py-3">
              <div><p className="text-sm font-medium">{tr(d.label) || tr("Device")}{d.endpoint === here && tr(" (this one)")}</p><p className="text-xs text-muted">{tr("Added {x}", { x: formatDate(d.created_at) })}</p></div>
              <Button variant="ghost" size="sm" disabled={busy} aria-label={tr("Remove {label}", { label: tr(d.label) })} onClick={() => void run(async () => {
                if (d.endpoint === here) await disablePush();
                else {
                  const { error: failure } = await browserClient().from("push_subscriptions").delete().eq("id", d.id);
                  if (failure) throw new Error("Could not remove the device.");
                }
                return "Device removed.";
              })}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
