"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/components/providers/user-provider";
import { copyLocalProducts, pendingLocalProducts } from "@/lib/products/import-local";
import { supabaseEnabled } from "@/lib/supabase/env";

export function ImportLocalBanner({ onDone }: { onDone: () => void }) {
  const user = useUser();
  const [count, setCount] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (supabaseEnabled) pendingLocalProducts().then((p) => setCount(p.length)).catch(() => undefined);
  }, []);
  if (!count) return null;

  async function copy() {
    setBusy(true);
    setError("");
    try {
      await copyLocalProducts(user.id);
      setCount(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not copy the products.");
      setCount((await pendingLocalProducts()).length);
    }
    setBusy(false);
    onDone();
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-cream/60 p-4 text-sm">
      <p>{count} {count === 1 ? "product is" : "products are"} saved only in this browser. Copy to your account? The originals stay here.</p>
      <Button size="sm" variant="accent" onClick={copy} disabled={busy}>{busy ? "Copying…" : "Copy to my account"}</Button>
      {error && <p role="alert" className="w-full text-accent-ink">{error}</p>}
    </div>
  );
}
