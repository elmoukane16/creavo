import "../theme.css";
import type { ThemeId } from "@/lib/themes/registry";
import { outfit } from "../fonts";

export function LandingFrame({ style, language, children }: { style: ThemeId; language: string; children: React.ReactNode }) {
  return <div data-theme="storefront" data-shop-theme={style} lang={language} style={{ "--shop": "var(--ink)" } as React.CSSProperties} className={`${outfit.variable} t-page t-page-strong @container min-h-full`}>{children}</div>;
}
