"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Thumb } from "@/components/shared/thumb";
import { pageSections } from "@/lib/data/studio";

function Block({ id }: { id: string }) {
  switch (id) {
    case "hero":
      return (
        <div className="grid grid-cols-2 items-center gap-4 bg-cream p-5">
          <div className="space-y-2"><div className="h-3 w-4/5 rounded bg-ink" /><div className="h-3 w-3/5 rounded bg-ink" /><div className="h-2 w-full rounded bg-ink/20" /><div className="mt-3 h-7 w-24 rounded-md bg-accent" /></div>
          <Thumb className="aspect-square w-full bg-white" />
        </div>
      );
    case "benefits":
      return <div className="grid grid-cols-3 gap-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="space-y-2"><div className="size-6 rounded-full bg-accent-soft" /><div className="h-2 w-4/5 rounded bg-ink/70" /><div className="h-2 w-full rounded bg-ink/15" /></div>)}</div>;
    case "gallery":
      return <div className="grid grid-cols-4 gap-2 p-5">{[0, 1, 2, 3].map((i) => <Thumb key={i} seed={i} className="aspect-square" />)}</div>;
    case "reviews":
      return <div className="space-y-2 bg-cream p-5"><div className="h-2 w-16 rounded bg-accent" /><div className="h-2 w-full rounded bg-ink/20" /><div className="h-2 w-2/3 rounded bg-ink/20" /></div>;
    case "faq":
      return <div className="space-y-2 p-5">{[0, 1, 2].map((i) => <div key={i} className="h-6 rounded-md border border-line" />)}</div>;
    case "guarantee":
      return <div className="flex items-center gap-3 p-5"><div className="size-8 rounded-full bg-ink" /><div className="space-y-2 flex-1"><div className="h-2 w-1/2 rounded bg-ink/70" /><div className="h-2 w-4/5 rounded bg-ink/15" /></div></div>;
    default:
      return <div className="space-y-2 bg-ink p-5"><div className="h-2 w-1/3 rounded bg-white/80" /><div className="h-7 rounded-md bg-white/15" /><div className="h-7 rounded-md bg-white/15" /><div className="h-8 rounded-md bg-accent" /></div>;
  }
}

export function PageCanvas() {
  const [on, setOn] = React.useState<Record<string, boolean>>(() => Object.fromEntries(pageSections.map((s) => [s.id, s.on])));

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Card>
        <CardHeader><div><CardTitle>Sections</CardTitle><CardDescription>Toggle blocks on or off</CardDescription></div></CardHeader>
        <CardContent className="space-y-1">
          {pageSections.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-lg px-2 py-2.5 hover:bg-cream/60">
              <span className="text-sm font-medium">{s.label}</span>
              <Switch checked={on[s.id]} onChange={(e) => setOn((p) => ({ ...p, [s.id]: e.target.checked }))} aria-label={`Show ${s.label}`} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-cream/50 p-4 sm:p-8">
        <div className="mx-auto max-w-md overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5"><span className="size-2 rounded-full bg-line" /><span className="size-2 rounded-full bg-line" /><span className="size-2 rounded-full bg-line" /></div>
          <div className="divide-y divide-line">
            {pageSections.filter((s) => on[s.id]).map((s) => <Block key={s.id} id={s.id} />)}
          </div>
        </div>
      </Card>
    </div>
  );
}