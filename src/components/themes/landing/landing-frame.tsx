import "../theme.css";
import type { ThemeId } from "@/lib/themes/registry";
import { fontsOf } from "../fonts";

export function LandingFrame({ style, language, children }: { style: ThemeId; language: string; children: React.ReactNode }) {
  return <div data-theme="storefront" data-shop-theme={style} lang={language} style={{ "--shop": "var(--ink)" } as React.CSSProperties} className={`${fontsOf(style)} @container min-h-full`}>{children}</div>;
}
