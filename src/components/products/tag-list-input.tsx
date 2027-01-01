"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TagListInput({ id, values, onChange, placeholder, max = 12 }: {
  id: string; values: string[]; onChange: (v: string[]) => void; placeholder: string; max?: number;
}) {
  const tr = useT();
  const [text, setText] = React.useState("");

  function add() {
    const v = text.trim();
    if (!v || values.length >= max || values.some((x) => x.toLowerCase() === v.toLowerCase())) { setText(""); return; }
    onChange([...values, v]);
    setText("");
  }

  return (
    <div>
      <div className="flex gap-2">
        <Input
          id={id} value={text} maxLength={140} placeholder={placeholder} disabled={values.length >= max}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        />
        <Button type="button" variant="outline" onClick={add} disabled={!text.trim() || values.length >= max} aria-label={tr("Add item")}><Plus /> {tr("Add")}</Button>
      </div>
      {values.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {values.map((v) => (
            <li key={v} className="flex items-center gap-1.5 rounded-full bg-cream py-1 pl-3 pr-1.5 text-sm">
              {v}
              <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={tr("Remove {v}", { v })} className="grid size-5 place-items-center rounded-full hover:bg-surface"><X className="size-3" /></button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">{tr("Press Enter to add. {n}/{max}", { n: values.length, max })}</p>
    </div>
  );
}