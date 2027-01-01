/** Lets Node tests import the app's own modules: "@/..." paths, and the browser client swapped for a test one. */
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const src = new URL("../../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@/lib/supabase/client") return { url: new URL("./test-client.ts", import.meta.url).href, shortCircuit: true };
    // Browser-only storage (IndexedDB); saving to Supabase never uses it.
    if (specifier === "@/lib/db/local-db") return { url: "data:text/javascript,export const openDb=()=>{throw new Error(\"No browser storage in tests\")};export const deleteByIndex=openDb;export const runOn=openDb;", format: "module", shortCircuit: true };
    const local = specifier.startsWith("@/") ? new URL(specifier.slice(2), src)
      : specifier.startsWith(".") && context.parentURL?.startsWith(src.href) ? new URL(specifier, context.parentURL) : null;
    if (!local) return next(specifier, context);
    for (const end of ["", ".ts", "/index.ts"]) {
      const url = new URL(local.href + end);
      if (/\.[a-z]+$/.test(url.pathname) && existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
