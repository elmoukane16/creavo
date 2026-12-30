"use client";

import * as React from "react";

/**
 * Saves 1.5s after the last change to an already saved record. `id` is null while nothing should
 * be saved. The first content seen for an id is what is already stored, so it is not written back.
 */
export function useAutosave(id: string | null, content: string, save: () => Promise<unknown>) {
  const [state, setState] = React.useState<"saving" | "saved" | "error" | null>(null);
  const baseline = React.useRef<{ id: string; content: string } | null>(null);
  const saveRef = React.useRef(save);
  React.useEffect(() => { saveRef.current = save; });

  React.useEffect(() => {
    if (!id) { baseline.current = null; setState(null); return; }
    if (baseline.current?.id !== id) { baseline.current = { id, content }; setState(null); return; }
    if (baseline.current.content === content) return;
    const timer = setTimeout(async () => {
      setState("saving");
      try {
        await saveRef.current();
        baseline.current = { id, content };
        setState("saved");
      } catch { setState("error"); }
    }, 1500);
    return () => clearTimeout(timer);
  }, [id, content]);

  return state === null ? "" : { saving: "Saving…", saved: "All changes saved.", error: "Could not save your latest changes. Use Save draft." }[state];
}
