"use client";

import * as React from "react";
import { formatNumber } from "../utils";
import { useLanguage } from "../language";
import { translate, type Values } from "./translate";

export type Translate = <S extends string | null | undefined>(text: S, values?: Values) => S extends string ? string : S;

/** `tr("Add product")`, or `tr("{n} files added", { n })`. */
export function useT(): Translate {
  const language = useLanguage();
  return React.useCallback(((text: string | null | undefined, values?: Values) => (text == null ? text : translate(language, text, values))) as Translate, [language]);
}

/** One text on a page that is drawn by the server. */
export function T({ children, values }: { children: string; values?: Record<string, number | string> }) {
  const tr = useT();
  const shown = values && Object.fromEntries(Object.entries(values).map(([k, v]) => [k, typeof v === "number" ? formatNumber(v) : v]));
  return <>{tr(children, shown)}</>;
}
