"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, Loader2, Search, Telescope } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useList } from "@/lib/commerce/use-list";
import { filterResearch, newResearch } from "@/lib/research/draft";
import { marketNames, searchLinks, type SearchLink } from "@/lib/research/markets";
import { addResearch, listResearch, type ResearchRow } from "@/lib/research/repository";
import { scoreOf, verdictOf } from "@/lib/research/score";
import { STAGES } from "@/lib/research/types";
import { formatCurrency, formatDate } from "@/lib/utils";

export function SearchLinks({ links }: { links: SearchLink[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {links.map((l) => (
        <li key={l.name}>
          <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex h-full min-h-11 items-start justify-between gap-3 rounded-lg border border-line p-3 transition-colors hover:bg-cream">
            <span><span className="block text-sm font-medium">{l.name}</span><span className="mt-0.5 block text-xs text-muted">{l.look}</span></span>
            <ExternalLink className="mt-0.5 size-4 shrink-0 text-muted" aria-label="Opens in a new tab" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function Row({ r }: { r: ResearchRow }) {
  const score = scoreOf(r, r.sources);
  const verdict = verdictOf(score);
  return (
    <li>
      <Link href={`/research/${r.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 transition-colors hover:bg-cream/40">
        <span className="min-w-0 flex-1 basis-56">
          <span className="block truncate text-sm font-medium">{r.name}</span>
          <span className="mt-0.5 block text-xs text-muted">{r.targetCountry}, updated {formatDate(r.updatedAt)}{r.price ? `, sells at ${formatCurrency(r.price, r.currency)}` : ""}</span>
        </span>
        <span className="text-xs text-muted">{r.sources.length} {r.sources.length === 1 ? "source" : "sources"}</span>
        <span className="text-sm tabular-nums"><span className="font-semibold">{score.points}</span> <span className="text-muted">of {score.possible} points</span></span>
        {verdict ? <Badge tone={verdict.tone}>{verdict.label}</Badge> : <Badge tone="outline">Not finished</Badge>}
        <Badge>{STAGES.find((s) => s.id === r.stage)!.label}</Badge>
      </Link>
    </li>
  );
}

export function ResearchView() {
  const router = useRouter();
  const { items, error, refresh } = useList(listResearch);
  const [idea, setIdea] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [addError, setAddError] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [market, setMarket] = React.useState("");
  const [stage, setStage] = React.useState("");

  const links = idea.trim().length >= 2 ? searchLinks(country, idea) : [];
  const rows = items && filterResearch(items, { q, country: market, stage });
  const same = items?.find((r) => r.targetCountry === country && r.name.trim().toLowerCase() === idea.trim().toLowerCase());

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (idea.trim().length < 2 || !country) return setAddError("Enter a product and choose a country.");
    setBusy(true);
    setAddError(null);
    try {
      router.push(`/research/${(await addResearch(newResearch(idea, country))).id}`);
    } catch (e) {
      setAddError(e instanceof Error ? e.message : "Could not save the research.");
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Product Research" description="Check a product in one country before you spend money on it. Every claim about the market keeps its link." />
      <Card className="mb-6 p-5">
        <form onSubmit={start} className="grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
          <FormField id="idea" label="Product to look into">
            <Input id="idea" value={idea} maxLength={120} onChange={(e) => setIdea(e.target.value)} placeholder="For example: neck massager" />
          </FormField>
          <FormField id="country" label="Country">
            <Select id="country" value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">Choose a country</option>
              {marketNames.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </FormField>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Start research</Button>
        </form>
        {addError && <p role="alert" className="mt-3 text-sm text-accent-ink">{addError}</p>}
        {same && <p role="status" className="mt-3 text-sm text-muted">You already have this one: <Link href={`/research/${same.id}`} className="font-medium text-ink underline underline-offset-4">open it</Link>.</p>}
        {links.length > 0 && (
          <div className="mt-5 border-t border-line pt-5">
            <p className="mb-3 text-sm text-muted">Look first, then start. These open the real sites; STORAVID does not read them for you.</p>
            <SearchLinks links={links} />
          </div>
        )}
      </Card>

      {error ? (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your research" description={error}><Button variant="outline" onClick={() => void refresh()}>Try again</Button></EmptyState></Card>
      ) : !rows ? (
        <Skeleton className="h-64" />
      ) : items.length === 0 ? (
        <Card><EmptyState icon={Telescope} title="No research yet" description="Enter a product and a country above to start." /></Card>
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your research" className="pl-9" aria-label="Search your research" />
            </div>
            <Select value={market} onChange={(e) => setMarket(e.target.value)} aria-label="Country" className="sm:w-44">
              <option value="">All countries</option>
              {[...new Set(items.map((r) => r.targetCountry))].sort().map((c) => <option key={c}>{c}</option>)}
            </Select>
            <Select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage" className="sm:w-40">
              <option value="">All stages</option>
              {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Select>
          </div>
          {rows.length ? <ul className="divide-y divide-line">{rows.map((r) => <Row key={r.id} r={r} />)}</ul> : <EmptyState icon={Telescope} title="Nothing matches" description="Try another search or filter." />}
        </Card>
      )}
    </>
  );
}
