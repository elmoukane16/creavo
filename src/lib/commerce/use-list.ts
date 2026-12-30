"use client";

import * as React from "react";

/** Loads a list once and on demand. `items` is null until the first load succeeds. */
export function useList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = React.useState<T[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setError(null);
      setItems(await load());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load.");
    }
  }, [load]);

  React.useEffect(() => { void refresh(); }, [refresh]);
  return { items, error, refresh };
}
