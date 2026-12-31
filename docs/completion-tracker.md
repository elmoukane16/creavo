# STORAVID completion tracker

Last updated 2027-01-01. Based on the code, not on plans. "Done" means built and tested; "Live" means on the production site.

## Branches

| Branch | Holds | State |
|---|---|---|
| `origin/main` (live) | Core platform, badge fix (`864a039`) | Live |
| `main` (local) | `94305c5` phone tab bar | Committed, not pushed |
| `worktree-product-launch` | Phase 1 AI Product Launch | Built, not merged |
| `phase-2-store-builder` | Phase 2 Full Store Builder, migration `0012` | Being built by another session |
| `storavid-crm` | CRM with migration `0013`, image ad maker, form-submit fix, this tracker | Built and tested locally |

## Modules

| # | Module | Status | What is there, and what is missing |
|---|---|---|---|
| 1 | Accounts, owner credits, dashboard, navigation, notifications | Live | Missing: French and English dashboard (only buyer pages are bilingual), a full profile page, usage history for merchants |
| 2 | AI Product Launch | Branch | Photos to product and draft landing page. Needs a free Gemini key added by the owner. Input by URL or video is not built |
| 3 | Product research | Missing | No free source of live market data has been chosen. A manual research workspace with scoring can be built without one |
| 4 | Product management | Partial, live | Catalog, images, prices, categories, status, search. Missing: variants, offers, duplication, import/export. Sold-out switch is in Phase 2. Product videos are not stored |
| 5 | Store builder | In progress | Phase 2 |
| 6 | Multi-product orders | In progress | Phase 2. Live orders hold one product |
| 7 | CRM | Branch | Profiles, notes, tags, contact history, order history, statistics, groups, follow-ups, call and WhatsApp, CSV import/export. Missing: saved custom groups, reminders sent as notifications, merging two numbers of one person |
| 8 | UGC video studio | Interface only | No generation provider is connected; the server answers "not configured". Script generation is not connected either |
| 9 | Male and female AI avatar video | Not possible free today | No avatar video has been generated or tested. See below |
| 10 | Product video generator | Interface only | Storyboard screen; no rendering |
| 11 | Image ads | Partial, branch | Ads drawn in the browser from product photos: three layouts, three sizes, price, pay-on-delivery line, PNG download. No AI generation or free-form image editing |
| 12 | Landing page builder | Live | Templates, copy, offer, FAQ, cash-on-delivery form, preview, publishing. Testimonials section not built |
| 13 | Media library | Missing | Images are managed per product only |
| 14 | Orders management | Live | One product per order; multi-product is in Phase 2 |

## Avatar video

A real talking presenter needs lip-sync video generation. The hosted services that do it well are paid or need a card.
Open models need a graphics card with several GB of its own memory; this computer has Intel HD 620 and 8 GB of RAM, and
Netlify functions cannot run them. A still picture with a voice track would not meet the requirement, so none is offered.
This stays open until there is revenue or a suitable computer. Check the licence of any open model before commercial use.

## Order of work left

1. Finish Phase 2 (other session).
2. Merge order: Phase 1, Phase 2, then `storavid-crm`; test the whole journey on a local database.
3. Product extras: duplication, import/export, offers.
4. Media library.
5. Image ads: more templates if wanted.
6. Research workspace (manual entry and scoring, clearly labelled as not live data).
7. French and English dashboard, last, because it touches every screen.

## Going live (each needs the owner's approval)

1. Back up the production database.
2. Apply migrations in number order: `0012` (Phase 2), then `0013`. Apply before deploying: the new Customers page
   needs the new columns.
3. Merge and push `main`; Netlify deploys automatically (15 credits per production deploy).
4. Check on the live site: sign in, customers, one test order on a landing page and in a shop.

## Free-tier limits to watch

Netlify Free: 300 credits a month, 15 per production deploy. Supabase Free: small database and file storage, and the
project pauses after a week without use. Check the current figures in each dashboard before launch.

## Known gaps in the tests

- The CRM was tried against a local stand-in running the real migrations, not against production Supabase.
- Desktop checks of the badge fix at 1280, 1366 and 1440px were not completed before the app restarted.
  Phone and public-page checks passed at 320 to 430px.
