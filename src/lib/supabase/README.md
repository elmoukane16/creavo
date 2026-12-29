# Supabase integration point

Not wired up yet. When ready:

1. `npm i @supabase/supabase-js @supabase/ssr`
2. Add `client.ts` (browser, anon key) and `server.ts` (cookies-based) here.
3. Replace the mock modules in `src/lib/data/*` with queries; page components already consume typed
   objects from those modules, so only the data layer changes.

Secrets live in `.env.local` (see `.env.example`). The service-role key must only be used on the server.
## Accounts, credits and the Owner

1. Create a free Supabase project and run the files in `supabase/migrations` in order.
2. In Authentication, add your own user, then turn off public sign-ups unless you want them.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and
   `OWNER_USER_ID` (your user's UUID) in `.env.local` and in the host's environment settings, then redeploy.
4. Sign in at `/sign-in`. Give other users credits by editing `credit_accounts`.

Unlimited credits come only from `OWNER_USER_ID` matching the signed-in user on the server
(`src/lib/server/entitlements.ts`). New AI routes must call `guardedAi` from `src/lib/server/ai-guard.ts`.