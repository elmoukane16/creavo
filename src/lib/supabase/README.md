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
## Transactional email (do this before inviting customers)

Supabase's built-in sender only delivers to members of the project's team, 2 messages per hour. Sign-up
confirmations and password resets for anyone else need custom SMTP. Checked 2026-12-30.

| Option | Free allowance | Needs your own domain |
| --- | --- | --- |
| Gmail SMTP with an app password (start here) | Gmail errors above about 500 a day | No |
| Resend | 100 a day, 3,000 a month | Yes, to send to other people |
| Brevo | 300 a day (from search results, official help pages could not be read) | Recommended by Brevo |

Gmail setup, using a Google account kept for STORAVID:

1. Turn on 2-Step Verification, then create an app password at https://myaccount.google.com/apppasswords.
2. Supabase > Authentication > Emails > SMTP Settings: enable custom SMTP. Host `smtp.gmail.com`, port `465`,
   username = the full Gmail address, password = the app password, sender email = the same address,
   sender name = `STORAVID`. Enter the password yourself; it is never stored in this project.
3. Authentication > Rate Limits: custom SMTP starts at 30 emails an hour.
4. Authentication > Emails: turn on the "password changed" security notification.
5. Test: register with an address that is not in your Supabase team, then use "Forgot password".

The app holds no SMTP settings because Supabase Auth sends these emails. Sender name and address are set
in step 2. Send failures are logged by `/api/auth` as `[auth-email]` with an error code and no address;
full detail is in Supabase > Logs > Auth. There are no order emails: the app has no orders yet.

With a domain, move to Resend: host `smtp.resend.com`, port `465`, username `resend`, password = API key.

## UGC and video projects

Run `supabase/migrations/0005_projects.sql` in the SQL Editor before deploying the code that uses it.
Projects and scripts are stored in the database. Generation job history and generated files stay in the
browser until a provider is connected.
