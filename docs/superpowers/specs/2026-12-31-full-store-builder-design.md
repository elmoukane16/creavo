# Full Store Builder (Phase 2): design

Status: approved and built on 2026-12-31, tested locally. Not pushed, merged or deployed; migration 0012 is not applied to production.
Branch: `phase-2-store-builder`, cut from `worktree-product-launch` because it adds approved launches to a store.

## Intent

A merchant publishes a complete online shop from products already in STORAVID. Buyers browse, fill one cart and pay on
delivery. The same product still sells through its own landing page, and every order arrives in the same Orders page.

**Goals:** homepage, catalog, categories, product pages, multi-product cart, COD checkout, navigation, header and footer,
customization, and automatic addition of approved launches.

**Not in Phase 2:** online payment, discount codes, stock counting, delivery fees by area, buyer accounts, reviews, own
domain names, several currencies in one cart, AI images.

**It has failed if** landing pages or their checkout change behaviour, a merchant must type a product twice, a buyer pays
a different total from the one they confirmed, or a shop shows invented reviews, stock levels or urgency.

## What exists today

- `stores` holds a name, domain, platform, currency and status. It has no public page. Some rows may describe shops hosted
  elsewhere, so a store must not become public by itself.
- `landing_pages` has one product per page and its own price, separate from the product's.
- `orders` holds one `product_name`, a total quantity (`items`) and a total. It cannot say what else was in a cart.
- `place_cod_order` is live. It checks a signed form, limits repeats and marks suspicious orders.
- Unread alerts, push notifications and order history react to any new order with `source = 'checkout'`.
- Products have one of 11 fixed categories, stored in English.
- Product photos are private, and each view creates a new temporary link.

## Approaches

| | A. Separate storefront records (chosen) | B. Extend landing pages | C. Extend `stores` |
|---|---|---|---|
| How | New tables linked to stores and products | Allow several products on a page | Add public columns to `stores` |
| For | Live landing pages and checkout stay untouched; easy to test and undo | Fewest new tables | One record per store |
| Against | Three new tables | Changes the live checkout; mixes the two modules | Shops hosted elsewhere sit beside public ones, and private and public fields mix |

B conflicts with keeping the Landing Page Builder independent. C makes accidental publishing easier.

## Data (one additive migration, `0012_storefronts.sql`)

**`storefronts`**, at most one per store: `store_id` (primary key), `owner_id`, `slug` (unique), `status` draft/published,
`published_at`, `language` fr/en, `tagline`, `about`, `accent`, `layout`, `logo_path`, `cover_path`, `sections` (order and
visibility), `phone`, `whatsapp`, `delivery_note`, `returns_note`.

**`store_products`**, which products a shop sells: `store_id` + `product_id` (primary key, so a product cannot be added
twice), `owner_id`, `visible`, `featured`, `sold_out`, `position`, `media` (addresses of its public photo
copies). No name, price or text is copied: the product record stays the only source.

**`order_items`**, one line per product: `id`, `order_id`, `owner_id`, `product_id` (emptied if the product is deleted),
`name`, `unit_price`, `quantity`. Name and price are copied so past orders never change.

**`orders`** gains `channel` (`''` or `store`). `source` stays `checkout`, so alerts, push and history work unchanged.
`product_name` becomes "Citrus Press + 2 more" and `items` the total quantity, so existing lists and exports still work.

All tables use Row Level Security limited to the owner. Links include `owner_id`, as elsewhere, so a shop cannot contain
another merchant's product. Deleting a store takes its shop offline and keeps its orders. Merchants can read
`order_items` but not write them. `orders` also needs a unique index on `id, owner_id` for that link.

## Rules

- **Price:** the shop uses the product's price. A landing page may keep its own offer; the builder shows a notice when they
  differ, with a link to each.
- **Currency:** a product is visible only if its currency matches the store's. Others are listed with the reason. Nothing
  is converted.
- **Shown to buyers:** the shop is published, the product is active, visible and in the right currency.
- **Editing a shop order:** its lines and quantity are fixed. The merchant can still change the total, for a price agreed by
  phone, and the details show it beside the sum of the lines.
- **Sold out:** a manual switch. The product stays visible but cannot be ordered.
- **Publishing needs:** a name, address, currency, at least one visible product, a phone or WhatsApp number, and delivery
  and returns information. The merchant writes both texts; STORAVID invents neither.

## What buyers see

Address: `/s/<shop>` on the current free site.

| Page | Address | Content |
|---|---|---|
| Home | `/s/<shop>` | Cover, featured products, categories, newest, about, how COD works |
| Catalog | `/products` | 24 per page, search by name, sort by newest or price |
| Category | `/c/<category>` | The same list, filtered |
| Product | `/products/<product>` | Photos, price, benefits, description, quantity, add to cart |
| Cart | `/cart` | Lines, quantities, total |
| Checkout | `/checkout` | Name, phone, city, address, note, order summary |
| Information | `/info` | Delivery, returns, contact |

Every page has a header (logo, search, categories, cart count) and footer (contact, information, "payment on delivery").
All text is French or English, including category names. `/s/` joins the
addresses that need no sign-in. The layout is designed for phones first.

```
+------------------------------+
| LOGO              search  (2)|
| All  Kitchen  Beauty  Home > |
|------------------------------|
|  [ cover photo ]             |
|  Tagline        [See all]    |
|------------------------------|
|  Featured                    |
|  [photo]        [photo]      |
|  Citrus Press   Desk lamp    |
|  5 000 FCFA     8 000 FCFA   |
|------------------------------|
|  Order > We call > Pay on    |
|  delivery                    |
+------------------------------+
```

## Cart and checkout

1. The cart stays in the buyer's browser, one per shop. It stores only product ids and quantities, never prices.
2. Opening the cart or checkout asks the server for current prices. Unavailable products are removed with a message.
3. `place_store_order` receives ids, quantities and the total the buyer saw. The database works out the real total. If they
   differ, no order is made: the buyer sees the new total and confirms again.
4. Order and lines are saved together or not at all.
5. The cart is emptied only after the order number arrives. Sending the same form twice returns the same order.

Limits: 20 different products and 10 of each. The new function applies the same protections as the landing page checkout:
hidden field, minimum fill time, signed form, limits per phone and network, one checkout at a time per merchant, and
warning marks. Shop forms are signed with a `store:` prefix, so a landing page form cannot be reused. The daily limit per
phone counts both channels.

The live checkout function is not edited. The rules therefore exist twice, and one shared test runs the same bad orders
through both so they cannot drift apart.

## Photos and free limits

Checked on 2026-12-31: Supabase Free includes 5 GB of traffic, 5 GB of cached traffic and 1 GB of files a month, and pauses
a project after a week without activity. Netlify Free includes 300 credits a month; traffic costs 20 per GB, and **when
credits run out every site in the team goes offline, including the dashboard**.

A catalog of full-size photos with new temporary links on each visit would waste most of that. So when a product is made
visible, the merchant's browser makes two smaller copies (480 px and 1080 px) in a new public folder, `store-media`. Only
photos a buyer could already see go there; originals stay private. The addresses do not change, so phones and Supabase
can reuse them. Changing a product's photos makes new copies. Hiding or archiving a product, or
unpublishing the shop, deletes them, though a cached copy may remain for a while.

Measured with 8 ordinary photographs: 10 KB small, 31 KB large on average; detailed product photos will be heavier. Pages load
195-285 KB of compressed scripts and styles on a first visit, kept by the browser afterwards.

## What merchants see

"My Stores" gains **Build shop** on each store, opening `/stores/<id>/shop`:

- **Products:** add from the library, order, feature, hide, mark sold out.
- **Design:** logo, cover, accent colour (refused if text would be hard to read), two layouts, section order.
- **Information:** tagline, about, contact, delivery, returns, language, address.
- **Preview and publish:** the buyer's own components, on phone or computer width, plus a list of what is missing.

Elsewhere:
- **AI Product Launch:** when the chosen store has a shop, a tick box "Also add to this shop". An approved product appears
  at once if the shop is published, and the box says so. Retrying does not add it twice.
- **Orders:** details list every line; a "Shop" or "Landing page" mark shows the channel.
- **Menu:** "Storefront", which opens landing pages today, becomes "Landing Pages", to avoid confusion with shops.

## Failure cases

| Case | Behaviour |
|---|---|
| Price changes while a buyer is checking out | New total shown; the buyer confirms again |
| Product hidden, sold out or archived in a cart | Removed or blocked, with its name |
| Connection drops after ordering | Trying again returns the same order |
| Browser refuses to store the cart | It works until the page closes, with a notice |
| Shop unpublished while someone browses | "This shop is closed" page; no order accepted |
| Photo copies fail to upload | Product stays hidden, with a retry |
| Shop address already taken | Clear message, nothing lost |

## Build order

Each stage ends with its own tests and a local commit. All testing uses the local Supabase stand-in from Phase 1.

1. **Database and checkout:** migration, rules, `place_store_order`, abuse tests on both checkouts.
2. **Buyer pages:** home, catalog, product, cart, checkout, in both languages; photo traffic measured.
3. **Shop builder:** four tabs, photo copies, preview, publishing checks.
4. **Connections:** Launch tick box, order lines and channel, menu label.
5. **Whole journey:** launch, add to shop, publish, order two products, manage the order; all existing tests, type check,
   production build.

**Done when** a buyer orders two products in one cart, one order with two lines reaches the merchant with the correct
total, the same product still sells on its landing page, another merchant sees none of it, and every existing test passes.

## Going live (separate approval)

Migration 0012 only adds tables, a column, an index, functions and a folder. It would be applied before the new code is deployed;
the current site ignores it. Phase 1 must be merged first.

## Decisions made for the owner to correct

1. Shops use the free `/s/<shop>` address; an own domain costs money.
2. Shop price always equals the product price.
3. Categories are the 11 existing ones, translated; renaming them comes later.
4. "Sold out" is a manual switch; there is no stock counting.
5. Delivery is described in text; no fee is calculated.
6. One language per shop, French or English.
7. Two layouts, not a free-form page designer.
