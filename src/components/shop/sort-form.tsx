"use client";

/** Works without JavaScript too: the button then appears. */
export function SortForm({ label, button, value, options, search }: { label: string; button: string; value: string; options: { id: string; label: string }[]; search: string }) {
  return (
    <form className="flex items-center gap-2 text-sm">
      {search && <input type="hidden" name="q" value={search} />}
      <label htmlFor="sort" className="text-muted">{label}</label>
      <select id="sort" name="sort" defaultValue={value} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="h-11 rounded-lg border border-muted/50 bg-white px-2">
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <noscript><button className="h-11 rounded-lg border border-muted/50 px-3">{button}</button></noscript>
    </form>
  );
}
