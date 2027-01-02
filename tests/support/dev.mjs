/**
 * TEST ONLY. Runs STORAVID against the local stand-ins: node tests/support/dev.mjs [--no-ai] [--port 3210] [--db-port 54399] [--built] [--no-owner] [--real-google]
 * --built runs the last production build instead; build it with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY=local-anon-key, because those two are fixed at build time.
 * Nothing here can reach the production database: every Supabase setting is replaced before the app starts.
 * --real-google talks to the real Google with the key in GOOGLE_SERVICE_ACCOUNT_FILE; the database stays the local one.
 * Sign in as owner@test.local or merchant@test.local; the password is LOCAL_PASSWORD in local-supabase.ts.
 */
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { carryCalls, startGoogle } from "./google-stand-in.ts";
import { ANON_KEY, OWNER, SERVICE_KEY, startLocalSupabase } from "./local-supabase.ts";

const option = (name, other) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : other);
const port = option("--port", "3210");
const ai = !process.argv.includes("--no-ai");
const supabase = await startLocalSupabase(Number(option("--db-port", 54399)));
console.log(`Local Supabase stand-in: ${supabase.url}`);
// A stand-in for Google Sheets too. What the database sends with pg_net online is carried to the app here.
const google = await startGoogle(Number(option("--google-port", 54398)));
await carryCalls(supabase.db, () => `http://localhost:${port}`);
const googleFetch = pathToFileURL(fileURLToPath(new URL("./google-fetch.mjs", import.meta.url))).href;
const standIn = pathToFileURL(fileURLToPath(new URL("./gemini-stand-in.mjs", import.meta.url))).href;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.argv.includes("--built") ? "start" : "dev", "-p", port], {
  stdio: "inherit",
  env: {
    ...process.env, NEXT_PUBLIC_SUPABASE_URL: supabase.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY, OWNER_USER_ID: process.argv.includes("--no-owner") ? "" : OWNER.id,
    GEMINI_API_KEY: ai ? "local-stand-in" : "", PEXELS_API_KEY: ai ? "local-stand-in" : "", PIXABAY_API_KEY: ai ? "local-stand-in" : "", GROQ_API_KEY: "", NODE_OPTIONS: `${process.argv.includes("--real-google") ? "" : `--import ${googleFetch}`}${ai ? ` --import ${standIn}` : ""}`,
    ...(process.argv.includes("--real-google") ? { GOOGLE_SERVICE_ACCOUNT_JSON: "" } : { GOOGLE_STAND_IN: google.url, GOOGLE_SERVICE_ACCOUNT_JSON: google.key }),
  },
});
app.on("exit", async (code) => { await supabase.stop(); process.exit(code ?? 0); });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => app.kill());
