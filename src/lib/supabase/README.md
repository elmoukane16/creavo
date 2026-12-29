# Supabase integration point

Not wired up yet. When ready:

1. `npm i @supabase/supabase-js @supabase/ssr`
2. Add `client.ts` (browser, anon key) and `server.ts` (cookies-based) here.
3. Replace the mock modules in `src/lib/data/*` with queries; page components already consume typed
   objects from those modules, so only the data layer changes.

Secrets live in `.env.local` (see `.env.example`). The service-role key must only be used on the server.