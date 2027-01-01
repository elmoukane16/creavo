"use client";

import * as React from "react";
import { useT } from "@/lib/i18n/use-t";
import { useLanguage } from "@/lib/language";

const END = " · STORAVID";

/** Tells browsers and screen readers the language of the page, and names the browser tab in it. */
export function PageLanguage() {
  const language = useLanguage();
  const tr = useT();
  React.useEffect(() => {
    document.documentElement.lang = language;
    return () => { document.documentElement.lang = "en"; };
  }, [language]);
  // Next.js writes the English title on every page change; it is kept so that the choice can be changed back.
  const english = React.useRef("");
  const shown = React.useRef("");
  React.useEffect(() => {
    const apply = () => {
      if (document.title !== shown.current) english.current = document.title;
      const name = english.current.endsWith(END) ? english.current.slice(0, -END.length) : "";
      const next = name ? tr(name) + END : english.current;
      shown.current = next;
      if (document.title !== next) document.title = next;
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [tr]);
  return null;
}
