"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/components/providers/user-provider";
import { copyLocalProducts, copyLocalProjects, pendingLocalProducts, pendingLocalProjects } from "@/lib/products/import-local";
import { supabaseEnabled } from "@/lib/supabase/env";

export function ImportLocalBanner({ onDone }: { onDone: () => void }) {
  const user = useUser();
  const [count, setCount] = React.useState({ products: 0, projects: 0 });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const recount = React.useCallback(async () => {
    const [products, projects] = await Promise.all([pendingLocalProducts(), pendingLocalProjects()]);
    setCount({ products: products.length, projects: projects.length });
  }, []);
  React.useEffect(() => {
    if (supabaseEnabled) recount().catch(() => undefined);
  }, [recount]);
  if (!count.products && !count.projects) return null;

  const found = [
    count.products && `${count.products} product${count.products === 1 ? "" : "s"}`,
    count.projects && `${count.projects} video project${count.projects === 1 ? "" : "s"}`,
  ].filter(Boolean).join(" and ");

  async function copy() {
    setBusy(true);
    setError("");
    try {
      await copyLocalProducts(user.id);
      await copyLocalProjects(user.id);
      await recount();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not copy to your account.");
      await recount();
    }
    setBusy(false);
    onDone();
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-cream/60 p-4 text-sm">
      <p>Saved only in this browser: {found}. Copy to your account? The originals stay here.</p>
      <Button size="sm" variant="accent" onClick={copy} disabled={busy}>{busy ? "Copying…" : "Copy to my account"}</Button>
      {error && <p role="alert" className="w-full text-accent-ink">{error}</p>}
    </div>
  );
}
