# STORAVID completion tracker

Last updated 2027-01-01. Based on the code, not on plans. "Done" means built and tested; "Live" means on the production site.

## Branches

| Branch | Holds | State |
|---|---|---|
| `origin/main` (live) | Core platform, badge fix, phone tab bar (`94305c5`) | Live |
| `main` (local) | One release: Phase 1, Phase 2, CRM and image ads | Tested together, not pushed |

## Modules

| # | Module | Status | What is there, and what is missing |
|---|---|---|---|
| 1 | Accounts, owner credits, dashboard, navigation, notifications | Live | Missing: a full profile page, usage history for merchants |
| 2 | AI Product Launch | Local main | Photos to product, draft landing page and optionally an online shop. Needs a free Gemini key added by the owner; real answers are untested. Links are saved, not read |
| 3 | Product research | Local main | Research per product and country for seven countries: problem, buyers, costs, profit, a score out of 100 with its rules shown, and sources with links. Demand and competition count only with a source. Country facts come from the World Bank (free, no key). Saves to Products as a draft. Ad libraries, marketplaces and Google Trends open as links: they block automatic reading, so STORAVID does not search them itself. Needs migration `0014` |
| 4 | Product management | Local main | Catalog, images, prices, categories, status, search. New: variants (colour, size, model, each with its own price, SKU and stock switch) that buyers choose in online shops, and CSV import and export with a preview, line-by-line errors and duplicates set aside. Variants need migration `0016`. Missing: stock counting, offers, a duplicate button; landing pages sell the product without a choice of variant; imported products have no photos |
| 5 | Store builder | Local main | Online shop at `/s/<shop>`: home, catalog, search, categories, cart, checkout, two layouts, publishing. Missing: own domain, delivery fees by area, discount codes |
| 6 | Multi-product orders | Local main | One order with a line per product, prices checked by the database |
| 7 | CRM | Local main | On phones and computers, in French and English: Customers tab, overview, search, groups, tags, sorting, profiles, notes, follow-ups, order history from shops and landing pages, calls, WhatsApp (asks for the country when a number has no code), CSV import/export. Missing: custom groups, reminders sent as notifications, merging two numbers of one person |
| 8 | UGC video studio | Interface only | Checked 2027-01-01: no script or video generator is connected and the server answers "not configured". The creators shown are a labelled demo list. Work continues in another session |
| 9 | Male and female AI avatar video | Not possible free today | Both are kept in the design. No avatar video has been generated or tested, and no lip-sync is claimed. See below |
| 10 | Product video generator | Interface only | Storyboard screen; no rendering. A slideshow video from product photos could be made free in the browser, without AI |
| 11 | Image ads | Partial, local main | Ads drawn in the browser from product photos: three layouts, three sizes, price, pay-on-delivery line, PNG download. No AI generation or free-form image editing |
| 12 | Landing page builder | Live | Templates, copy, offer, FAQ, cash-on-delivery form, preview, publishing. Testimonials section not built |
| 13 | Media library | Local main | Images and videos in private storage: folders, search, filters, product link, preview, download, delete, previews made in the browser, duplicates found by fingerprint, 8 MB per image, 25 MB per video, 300 MB per merchant. Products and AI Launch pick photos from it (landing pages and shops use product photos); Image Studio saves ads to it. Missing: UGC Studio is not connected yet. Needs migration `0015` |
| 14 | Orders management | Live | Several products per order come with this release |
| 15 | Analytics | Local main | Orders, sales, money received, average order, delivery and confirmation rates, customers; by product, country, source and city, with period, country, source and store filters. From saved orders only; currencies are kept apart. Missing: ad costs and profit, which STORAVID does not know |
| 16 | French and English dashboard | Local main | Every merchant screen, sign-in, messages, dates and amounts (`src/lib/i18n`). English text is the key; `tests/localization.test.ts` fails when a new text has no French. Chosen in Settings, on the sign-in page or in Customers, and kept on the device. Order alerts show both languages, because the server does not know the device's choice. Stored values stay English; only their display changes |

## Avatar video

A real talking presenter needs lip-sync video generation. The hosted services that do it well are paid or need a card.
Open models need a graphics card with several GB of its own memory; this computer has Intel HD 620 and 8 GB of RAM, and
Netlify functions cannot run them. A still picture with a voice track would not meet the requirement, so none is offered.
This stays open until there is revenue or a suitable computer. Check the licence of any open model before commercial use.

## Order of work left

1. Product extras: a duplicate button and offers.
2. ~~Media library~~ Built.
3. Image ads: more templates if wanted.
4. ~~Research workspace~~ Built.
5. ~~French for the rest of the dashboard~~ Built.

## Going live (each needs the owner's approval)

1. Back up the production database.
2. Apply migrations in number order: `0012` (Phase 2), `0013` (CRM), `0014` (research), `0015` (media), then `0016` (variants). Apply before deploying: the new Customers page
   needs the new columns.
3. Merge and push `main`; Netlify deploys automatically (15 credits per production deploy).
4. Check on the live site: sign in, customers, one test order on a landing page and in a shop.

## Free-tier limits to watch

Netlify Free: 300 credits a month, 15 per production deploy. Supabase Free: small database and file storage, and the
project pauses after a week without use. Check the current figures in each dashboard before launch.

## Known gaps in the tests

- Everything was tried on a local copy: the production build, the real migrations and a stand-in for Supabase. Sign-in,
  photo storage and speed on the real services still need a check after deploying.
- Real Gemini answers are untested; there is no key yet.
- Screens were checked at 375, 1280 and 1360px, in one browser engine (Chromium).
