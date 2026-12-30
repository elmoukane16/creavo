# Connecting Supabase

The app runs as a browser-only demo until these variables are set. Free plan is enough.

## 1. Create the project
<https://supabase.com/dashboard> > New project. Choose the **Free** plan. Supabase asks for a database
password: generate one, store it in your password manager. The app does not use it.

## 2. Create the tables
SQL Editor > New query. Paste and run each file in `supabase/migrations`, in order:
`0001_products.sql`, `0002_ugc.sql`, `0003_credits.sql`, `0004_platform.sql`. Re-running is safe.

## 3. Copy the keys
Project Settings > API Keys (the URL is under Data API, or the Connect button):

| Variable | Value | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon or publishable key | No |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role or secret key | **Yes. Never share it** |
| `OWNER_USER_ID` | your user's UUID (step 6) | Keep private |

## 4. Allow the site's links
Authentication > URL Configuration: Site URL `https://storavid-wtn2.netlify.app`.
Redirect URLs: `https://storavid-wtn2.netlify.app/auth/callback` and `http://localhost:3000/auth/callback`.

## 5. Add the variables
Netlify > the project > Environment variables (mark the service key as secret), and `.env.local` for
local work. `NEXT_PUBLIC_*` values are read at build time, so redeploy after changing them.

## 6. Make yourself the Owner
Register at `/sign-up`, confirm the email, then copy your user ID from Authentication > Users into
`OWNER_USER_ID` and redeploy.

Supabase's built-in email sender has a very low hourly limit and may only deliver to your own team's
addresses. Before inviting customers, set up SMTP under Authentication > Emails.

## Rules for new code
Unlimited credits come only from `OWNER_USER_ID` (`src/lib/server/entitlements.ts`). New AI routes must
call `guardedAi` from `src/lib/server/ai-guard.ts`. New tables need Row Level Security and a test in
`tests/database.test.ts`.