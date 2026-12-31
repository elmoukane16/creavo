# AI Product Launch (Phase 1): design and build notes

Status: design approved by the owner on 2026-12-31. No feature code written yet.
Branch: `worktree-product-launch` (from 17a9164). Baseline: 123/123 tests pass, `tsc` clean.

## Intent
One product photo becomes a saved product, organised marketing copy and a draft landing page, without entering
anything twice. It is the foundation for: 2 Full Store Builder, 3 Creative Studio, 4 Campaign Studio,
5 Meta/TikTok APIs, 6 full automation. The Full Store Builder does not exist in this repo yet.

## Rules
- Zero spending: no billing, card, paid API or trial. Fully usable by hand with no key or no quota left.
- Before photos go to Gemini: show Google's data-use terms (content improves products, people may review it) and
  get the merchant's consent. Tell them not to send personal or confidential information. The server must also refuse
  a request without consent.
- Never invent materials, certifications, guarantees, specifications or results; return those as questions.
- No push, deploy, or production Supabase change without approval. Do not touch the main checkout's unsaved files.
- `.env.local` in the main checkout points at PRODUCTION Supabase. Do not copy it here for testing.

## Flow (`/launch`, "AI Product Launch" in the menu; `/products/new` stays)
1. Photos, country, price, currency, language; optional product or video link, kept as reference, not analysed.
2. Consent, then analysis; or "Fill in by hand".
3. Review: each AI value is marked "AI suggestion" until confirmed or edited. Missing facts show as questions.
4. Likely duplicate: offer to update the existing product or create a new one.
5. Approve: save product, copy assets and a DRAFT landing page. Publishing stays in the Landing Page Builder.
   A retry after a partial failure must not create a second product or page.

## Data: no migration needed
- Product: `productRepository.create/update`. Page: `savePage`; move `draftFrom` out of
  `landing-pages/pages-view.tsx` into `lib/storefront` and share it.
- Assets: `assetRepository.add` with kind `copy` (angles, selling points, problems solved, audience) and `landing-page`.
  `source` is free text. `product-history.tsx` lists copy titles but not their text, so add a way to read it.
- `ai_usage.feature` is free text. Add a `product-analysis` feature to `FEATURE_PRICES`; use `guardedAi`.
- Limits: name 2-120, description 2000, page headline 200, tag 140 characters and 12 per list.
  Category must be one of `lib/products/options.ts`.

## Gemini (server only, `GEMINI_API_KEY`, never NEXT_PUBLIC_)
From Google's docs, read 2026-12-31:
- POST `https://generativelanguage.googleapis.com/v1beta/interactions`; headers `x-goog-api-key`,
  `Api-Revision: 2026-05-20`. Body: `model`, `input: [{type:"text",text},{type:"image",data,mime_type}]`,
  `response_format: {type:"text",mime_type:"application/json",schema}`. Whole request at most 20 MB.
- `gemini-3.8-flash`: free input and output confirmed; image input NOT confirmed.
  `gemini-helium`: free input and output and image input confirmed.
- 429 = `rate_limit_exceeded` or `quota_exceeded`; 401 = bad key. Errors: `{"error":{"code","message"}}`.
- Free tier may not serve users in the EEA, UK or Switzerland. No free image generation was found.
- STILL TO CHECK in the API reference: the raw response envelope, and how blocks and cutoffs are reported.
- `runAiFeature` turns every provider error into a generic 502; quota exhaustion needs its own message.
- App images are WebP or PNG; the docs' examples confirm only JPEG and PNG, so convert to JPEG before sending.

## Test plan
- Unit: consent refusal, output cleaning (limits, category, unsupported claims), duplicates, retry safety, quota, no key.
- End to end without production: no Docker or Supabase CLI on this PC. Use a small local stand-in for the Supabase API over
  PGlite with the real migrations (see `tests/database.test.ts`), and a clearly labelled Gemini stub.
  A real Gemini run needs the owner's own free key.
