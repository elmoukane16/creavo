-- Shop themes, a price per shop, percentage or manual offers, real stock, one offer after the order, and landing pages.
-- Additive and safe to run again. Requires 0012, 0016 and 0017. A shop without a theme keeps its design and its totals.

-- Stores and shops ---------------------------------------------------------------------------------------------------
alter table public.stores add column if not exists country text not null default '' check (char_length(country) <= 60);

-- The seven themes are known here; the site only offers the ones that are finished. '' is the design from before themes.
alter table public.storefronts add column if not exists theme text not null default ''
  check (theme in ('', 'seve', 'velours', 'bazar', 'nid', 'pousse', 'peche', 'affiche'));
-- Empty means "told on the phone". 0 means free. Anything else is added to the total.
alter table public.storefronts add column if not exists delivery_fee numeric(12, 2) check (delivery_fee >= 0);

create or replace function public.valid_slides(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 5 and not exists (
    select 1 from jsonb_array_elements(p) s
    where jsonb_typeof(s) <> 'object'
       or coalesce(s->>'id', '') !~ '^[A-Za-z0-9-]{1,40}$'
       or char_length(coalesce(s->>'title', '')) > 80 or char_length(coalesce(s->>'text', '')) > 160 or char_length(coalesce(s->>'button', '')) > 30
       or coalesce(s->>'phone', '') !~ '^([0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200})?$'
       or coalesce(s->>'desktop', '') !~ '^([0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200})?$'
       -- Only pages of the same shop: a slide can never send a buyer elsewhere.
       or coalesce(s->>'link', '') !~ '^(products(/[a-z0-9-]{1,120})?|c/[a-z0-9-]{1,80}|info)?$'
       or jsonb_typeof(coalesce(s->'hidden', 'false')) <> 'boolean');
$$;
alter table public.storefronts add column if not exists slides jsonb not null default '[]' check (public.valid_slides(slides));

-- What the merchant really accepts. Only what is ticked is shown, on the page and in the shop's conditions. Every order here is paid on delivery.
create or replace function public.valid_guarantee(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object' and p - 'cod' - 'open' - 'damaged' - 'exchange' - 'whatsapp' = '{}' and coalesce(p->>'exchange', '0') ~ '^[0-9]{1,2}$'
    and not exists (select 1 from jsonb_each(p - 'exchange') g where jsonb_typeof(g.value) <> 'boolean');
$$;
alter table public.storefronts add column if not exists guarantee jsonb not null default '{"cod": true}' check (public.valid_guarantee(guarantee));

-- Products -----------------------------------------------------------------------------------------------------------
-- Empty stock means "not counted".
alter table public.products add column if not exists stock integer check (stock >= 0);
alter table public.product_variants add column if not exists stock integer check (stock >= 0);
-- One of the product's own photos.
alter table public.product_variants add column if not exists image_id text not null default '' check (char_length(image_id) <= 80);
-- What the options are called, and how one piece and several pieces are named: {"size": "Contenance", "one": "flacon", "many": "flacons"}.
create or replace function public.valid_labels(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object' and not exists (select 1 from jsonb_each(p) e
    where e.key not in ('color', 'size', 'model', 'one', 'many') or jsonb_typeof(e.value) <> 'string' or char_length(e.value #>> '{}') > 30);
$$;
alter table public.products add column if not exists option_labels jsonb not null default '{}' check (public.valid_labels(option_labels));

-- A product's price and offers in one shop ---------------------------------------------------------------------------
-- One rule everywhere: {"mode": "percent", "percent": 10} or {"mode": "manual", "price": 21000}.
create or replace function public.valid_rule(p jsonb, p_signed boolean, p_free boolean) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object' and case p->>'mode'
    when 'percent' then coalesce(p->>'percent', '') ~ '^-?[0-9]{1,3}$' and (p->>'percent')::integer % 5 = 0
      and (p->>'percent')::integer between case when p_signed then -95 else 5 end and case when p_signed or p_free then 100 else 95 end
    when 'manual' then coalesce(p->>'price', '') ~ '^[0-9]{1,9}([.][0-9]{1,2})?$' and (p_free or (p->>'price')::numeric > 0)
    else false end;
$$;
create or replace function public.valid_pricing(p jsonb) returns boolean language plpgsql immutable set search_path = public as $$
declare k text; uuid_like constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
begin
  if jsonb_typeof(p) <> 'object' or length(p::text) > 20000 then return false; end if;
  if coalesce(p->>'rounding', '0') not in ('0', '1', '5', '10', '100', '500', '1000') then return false; end if;
  foreach k in array array['cost', 'other'] loop
    if coalesce(p->>k, '0') !~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then return false; end if;
  end loop;
  if exists (select 1 from jsonb_each(coalesce(p->'variants', '{}')) v where v.key !~ uuid_like or not public.valid_rule(v.value, true, false)) then return false; end if;
  -- A whole order can never be free, so an offer on quantity stops before 100 %.
  if jsonb_array_length(coalesce(p->'quantity'->'tiers', '[]')) > 6
     or exists (select 1 from jsonb_array_elements(coalesce(p->'quantity'->'tiers', '[]')) t
                where coalesce(t->>'quantity', '') !~ '^([2-9]|10)$' or not public.valid_rule(t, false, false))
     or (select count(distinct t->>'quantity') <> count(*) from jsonb_array_elements(coalesce(p->'quantity'->'tiers', '[]')) t) then return false; end if;
  foreach k in array array['addon', 'after'] loop
    if p ? k and (coalesce(p->k->>'product', '') !~ uuid_like or not public.valid_rule(p->k, false, true)) then return false; end if;
  end loop;
  if jsonb_array_length(coalesce(p->'also'->'products', '[]')) > 4
     or exists (select 1 from jsonb_array_elements_text(coalesce(p->'also'->'products', '[]')) x where x !~ uuid_like) then return false; end if;
  return true;
exception when others then return false;
end $$;
-- The price typed for this shop. It counts only while the shop still sells in the currency it was typed in.
alter table public.store_products add column if not exists price numeric(12, 2) check (price > 0);
alter table public.store_products add column if not exists price_currency text not null default '' check (char_length(price_currency) in (0, 3));
alter table public.store_products add column if not exists pricing jsonb not null default '{}' check (public.valid_pricing(pricing));
-- A shop that changes its currency: an amount typed in the old one is never read in the new one. Typed offers, costs and the delivery fee are set
-- aside under their own currency, and come back as they were if the shop returns to it. Nothing is converted.
alter table public.store_products add column if not exists other_pricing jsonb not null default '{}' check (jsonb_typeof(other_pricing) = 'object' and length(other_pricing::text) <= 60000);
alter table public.storefronts add column if not exists other_fees jsonb not null default '{}' check (jsonb_typeof(other_fees) = 'object' and length(other_fees::text) <= 2000);
create or replace function public.shop_changes_currency() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.store_products set pricing = coalesce(other_pricing->new.currency, '{}'), other_pricing = (other_pricing - new.currency) || case when pricing = '{}' then '{}'::jsonb else jsonb_build_object(old.currency, pricing) end
    where store_id = new.id and (pricing <> '{}' or other_pricing ? new.currency);
  update public.storefronts set delivery_fee = (other_fees->>new.currency)::numeric, other_fees = (other_fees - new.currency) || case when delivery_fee is null then '{}'::jsonb else jsonb_build_object(old.currency, delivery_fee) end
    where store_id = new.id and (delivery_fee is not null or other_fees ? new.currency);
  return new;
end $$;
revoke all on function public.shop_changes_currency() from public, anon, authenticated;
drop trigger if exists stores_currency on public.stores;
create trigger stores_currency after update of currency on public.stores for each row when (old.currency is distinct from new.currency) execute function public.shop_changes_currency();

-- Price arithmetic. src/lib/pricing/engine.ts does the same for the merchant's screen; a test compares the two. ------
create or replace function public.money_unit(p_currency text) returns numeric language sql immutable as $$
  select case when p_currency in ('XOF', 'XAF', 'GNF', 'CDF', 'TZS') then 1 else 0.01 end;
$$;
-- An amount changed by a percentage (-10 takes 10 % off), then rounded. A rounding never makes something free or dearer.
-- Dirhams have centimes, and a price typed with some keeps them, but a percentage gives whole dirhams: nobody pays 103.20 at the door.
create or replace function public.percent_price(p_normal numeric, p_percent integer, p_rounding numeric, p_currency text) returns numeric language sql immutable set search_path = public as $$
  with whole as (select case when p_currency = 'MAD' then 1 else public.money_unit(p_currency) end as unit),
  exact as (select coalesce(nullif(round(p_normal * (100 + p_percent) / 100 / unit) * unit, 0), round(p_normal * (100 + p_percent) / 100 / public.money_unit(p_currency)) * public.money_unit(p_currency)) as v from whole),
  rounded as (select v, case when p_rounding > 0 then round(p_normal * (100 + p_percent) / 100 / p_rounding) * p_rounding else v end as r from exact)
  select case when p_percent = 0 then p_normal when p_percent = -100 then 0 when r = 0 then v
              when p_percent < 0 then least(r, p_normal) else greatest(r, p_normal) end from rounded;
$$;
-- What an offer costs. p_base is the amount a manual price was typed for, p_normal what the chosen pieces cost without it:
-- with a dearer size, a manual offer takes the same amount off.
create or replace function public.offer_price(p_rule jsonb, p_base numeric, p_normal numeric, p_rounding numeric, p_currency text) returns numeric language sql immutable set search_path = public as $$
  select case when p_rule->>'mode' = 'percent' then public.percent_price(p_normal, -(p_rule->>'percent')::integer, p_rounding, p_currency)
              else least(p_normal, greatest(0, p_normal - (p_base - (p_rule->>'price')::numeric))) end;
$$;
create or replace function public.variant_price(p_pricing jsonb, p_variant uuid, p_own numeric, p_base numeric, p_currency text) returns numeric language sql immutable set search_path = public as $$
  select case r->>'mode' when 'percent' then public.percent_price(p_base, (r->>'percent')::integer, coalesce((p_pricing->>'rounding')::numeric, 0), p_currency)
                         when 'manual' then (r->>'price')::numeric else coalesce(p_own, p_base) end
  from (select p_pricing->'variants'->(p_variant::text) as r) x;
$$;

-- Orders -------------------------------------------------------------------------------------------------------------
alter table public.orders add column if not exists delivery_fee numeric(12, 2) not null default 0 check (delivery_fee >= 0);
-- The one offer after the order: '' not asked yet, then shown, and the buyer's answer.
alter table public.orders add column if not exists after_offer text not null default '' check (after_offer in ('', 'shown', 'yes', 'no'));
-- What the line really cost. unit_price times quantity can miss it by a cent when an offer does not divide evenly.
alter table public.order_items add column if not exists line_total numeric(12, 2) check (line_total >= 0);
alter table public.order_items add column if not exists normal_price numeric(12, 2);
alter table public.order_items add column if not exists offer text not null default '' check (offer in ('', 'quantity', 'addon', 'also', 'after'));
-- The product whose offer brought this line.
alter table public.order_items add column if not exists offer_host uuid;
-- True when this line was taken out of a counted stock, so a cancelled order puts it back once.
alter table public.order_items add column if not exists stock_held boolean not null default false;

create table if not exists public.offer_views (
  store_id uuid not null,
  owner_id uuid not null,
  product_id uuid not null,
  kind text not null check (kind in ('quantity', 'addon', 'also', 'after')),
  shown integer not null default 0,
  primary key (store_id, product_id, kind),
  foreign key (store_id, owner_id) references public.stores (id, owner_id) on delete cascade,
  foreign key (product_id, owner_id) references public.products (id, owner_id) on delete cascade
);
alter table public.offer_views enable row level security;
drop policy if exists offer_views_read on public.offer_views;
create policy offer_views_read on public.offer_views for select to authenticated using (owner_id = auth.uid());
revoke all on public.offer_views from anon, authenticated;
grant select on public.offer_views to authenticated;
grant all on public.offer_views to service_role;

-- A shop order's lines stay fixed (0012), except for the one product its buyer adds right after ordering.
create or replace function public.keep_shop_order_lines() returns trigger language plpgsql as $$
begin
  if old.channel = 'store' and coalesce(current_setting('storavid.adding', true), '') <> old.id::text then
    new.channel := old.channel;
    new.product_name := old.product_name;
    new.items := old.items;
    new.delivery_fee := old.delivery_fee;
    new.after_offer := old.after_offer;
  end if;
  return new;
end $$;

-- Stock follows the order: back on the shelf when it is cancelled or returned, and taken again if that is undone.
create or replace function public.move_order_stock(p_order uuid, p_sign integer) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.product_variants v set stock = greatest(0, v.stock + p_sign * i.n)
  from (select variant_id, sum(quantity)::integer n from public.order_items where order_id = p_order and stock_held and variant_id is not null group by 1) i
  where v.id = i.variant_id and v.stock is not null;
  update public.products p set stock = greatest(0, p.stock + p_sign * i.n)
  from (select product_id, sum(quantity)::integer n from public.order_items where order_id = p_order and stock_held and variant_id is null and product_id is not null group by 1) i
  where p.id = i.product_id and p.stock is not null;
end $$;
create or replace function public.order_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare ended constant text[] := array['cancelled', 'returned', 'refunded'];
begin
  if tg_op = 'DELETE' then
    if old.status <> all (ended || 'delivered'::text) then perform public.move_order_stock(old.id, 1); end if;
    return old;
  end if;
  if (old.status = any (ended)) <> (new.status = any (ended)) then
    perform public.move_order_stock(new.id, case when new.status = any (ended) then 1 else -1 end);
  end if;
  return null;
end $$;
drop trigger if exists orders_stock on public.orders;
create trigger orders_stock after update of status on public.orders for each row when (new.channel = 'store') execute function public.order_stock();
drop trigger if exists orders_stock_delete on public.orders;
create trigger orders_stock_delete before delete on public.orders for each row when (old.channel = 'store') execute function public.order_stock();

-- Offers and the delivery price count in a shop with a theme, and on a landing page of the new kind whatever its shop looks like.
create or replace function public.offers_on(p_theme text) returns boolean language sql stable as $$
  select p_theme <> '' or coalesce(current_setting('storavid.page', true), '') <> '';
$$;

-- What is on sale ----------------------------------------------------------------------------------------------------
-- The price a product starts from in a shop: the one typed for it, or the product's own when the currency is the same.
create or replace function public.store_price(sp public.store_products, p public.products, p_currency text) returns numeric language sql stable as $$
  select coalesce(case when sp.price_currency = p_currency then sp.price end, case when p.currency = p_currency then p.price end);
$$;

create or replace function public.shop_catalog(p_slug text)
returns table (id uuid, slug text, name text, description text, category text, price numeric, compare_at_price numeric,
               benefits text[], features text[], media jsonb, featured boolean, sold_out boolean, place integer, added timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.slug, p.name, p.description, p.category, coalesce(v.lowest, b.base),
         case when p.currency = s.currency and p.compare_at_price > coalesce(v.lowest, b.base) then p.compare_at_price end, p.benefits, p.features,
         sp.media, sp.featured, sp.sold_out or case when v.total > 0 then v.lowest is null else coalesce(p.stock = 0, false) end, sp.position, sp.created_at
  from public.storefronts f
  join public.stores s on s.id = f.store_id and s.status = 'active'
  join public.store_products sp on sp.store_id = f.store_id and sp.visible and jsonb_array_length(sp.media) > 0
  join public.products p on p.id = sp.product_id and p.status = 'active'
  cross join lateral (select public.store_price(sp, p, s.currency) as base) b
  left join lateral (select count(*) as total, min(public.variant_price(sp.pricing, x.id, case when p.currency = s.currency then x.price end, b.base, s.currency))
                              filter (where x.available and coalesce(x.stock, 1) > 0) as lowest
                     from public.product_variants x where x.product_id = p.id) v on true
  where f.slug = p_slug and f.status = 'published' and b.base is not null;
$$;

create or replace function public.shop_sellable(p_slug text)
returns table (id uuid, product_id uuid, variant_id uuid, slug text, name text, category text, price numeric, compare_at_price numeric, media jsonb, sold_out boolean,
               product_name text, label text, stock integer, image text, base numeric, pricing jsonb, place integer)
language sql stable security definer set search_path = public as $$
  select c.id, c.id, null::uuid, c.slug, c.name, c.category, c.price, c.compare_at_price, c.media, c.sold_out,
         c.name, '', p.stock, coalesce(c.media->0->>'s', ''), c.price, sp.pricing, 0
  from public.shop_catalog(p_slug) c
  join public.storefronts f on f.slug = p_slug
  join public.store_products sp on sp.store_id = f.store_id and sp.product_id = c.id
  join public.products p on p.id = c.id
  where not exists (select 1 from public.product_variants v where v.product_id = c.id)
  union all
  select v.id, c.id, v.id, c.slug, c.name || ' – ' || public.variant_label(v.color, v.size, v.model), c.category, x.price,
         case when p.currency = s.currency and p.compare_at_price > x.price then p.compare_at_price end, c.media,
         c.sold_out or not v.available or coalesce(v.stock = 0, false),
         c.name, public.variant_label(v.color, v.size, v.model), v.stock,
         coalesce((select m->>'s' from jsonb_array_elements(c.media) m where m->>'id' = v.image_id limit 1), c.media->0->>'s', ''), b.base, sp.pricing, v.position
  from public.shop_catalog(p_slug) c
  join public.storefronts f on f.slug = p_slug
  join public.stores s on s.id = f.store_id
  join public.store_products sp on sp.store_id = f.store_id and sp.product_id = c.id
  join public.products p on p.id = c.id
  join public.product_variants v on v.product_id = c.id
  cross join lateral (select public.store_price(sp, p, s.currency) as base) b
  cross join lateral (select public.variant_price(sp.pricing, v.id, case when p.currency = s.currency then v.price end, b.base, s.currency) as price) x;
$$;

create or replace function public.shop_buyable(p_slug text)
returns table (id uuid, product_id uuid, variant_id uuid, slug text, name text, category text, price numeric, compare_at_price numeric, media jsonb, sold_out boolean)
language sql stable security definer set search_path = public as $$
  select id, product_id, variant_id, slug, name, category, price, compare_at_price, media, sold_out from public.shop_sellable(p_slug);
$$;

-- A shop opens only with something to sell, now also counting products priced for this shop alone.
create or replace function public.check_storefront() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'published' then
    if new.phone = '' and new.whatsapp = '' then raise exception 'contact_required'; end if;
    if btrim(new.delivery_note) = '' then raise exception 'delivery_required'; end if;
    if btrim(new.returns_note) = '' then raise exception 'returns_required'; end if;
    if (tg_op = 'INSERT' or old.status <> 'published') and not exists (
      select 1 from public.store_products sp
      join public.products p on p.id = sp.product_id
      join public.stores s on s.id = sp.store_id
      where sp.store_id = new.store_id and sp.visible and p.status = 'active' and public.store_price(sp, p, s.currency) is not null)
    then raise exception 'product_required'; end if;
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end $$;

create or replace function public.public_shop(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'slug', f.slug, 'name', s.name, 'currency', s.currency, 'country', s.country, 'language', f.language, 'tagline', f.tagline, 'about', f.about,
    'accent', f.accent, 'layout', f.layout, 'sections', f.sections, 'logoPath', f.logo_path, 'coverPath', f.cover_path,
    'theme', f.theme, 'deliveryFee', f.delivery_fee, 'guarantee', f.guarantee,
    'slides', coalesce((select jsonb_agg(x.value - 'hidden' order by x.ordinality) from jsonb_array_elements(f.slides) with ordinality x where not coalesce((x.value->>'hidden')::boolean, false)), '[]'),
    'phone', f.phone, 'whatsapp', f.whatsapp, 'deliveryNote', f.delivery_note, 'returnsNote', f.returns_note,
    'categories', coalesce((select jsonb_agg(c.category order by c.n desc, c.category)
                            from (select category, count(*) n from public.shop_catalog(p_slug) group by category) c), '[]'::jsonb))
  from public.storefronts f join public.stores s on s.id = f.store_id and s.status = 'active'
  where f.slug = p_slug and f.status = 'published';
$$;

-- The offers on quantity for identical pieces, as the cards on the product page show them.
create or replace function public.quantity_offers(p_pricing jsonb, p_base numeric, p_price numeric, p_currency text) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('quantity', q, 'total', total, 'saved', q * p_price - total) order by q), '[]')
  from (select (t->>'quantity')::integer as q,
               public.offer_price(t, p_base * (t->>'quantity')::integer, p_price * (t->>'quantity')::integer, coalesce((p_pricing->>'rounding')::numeric, 0), p_currency) as total
        from jsonb_array_elements(case when coalesce((p_pricing->'quantity'->>'on')::boolean, false) then coalesce(p_pricing->'quantity'->'tiers', '[]') else '[]' end) t) x
  where total > 0 and total < q * p_price;
$$;

create or replace function public.public_shop_product(p_slug text, p_product text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'name', c.name, 'category', c.category, 'price', c.price, 'compareAtPrice', c.compare_at_price,
    'soldOut', c.sold_out, 'image', coalesce(c.media->0->>'s', ''), 'stock', p.stock, 'labels', p.option_labels,
    'offers', case when not public.offers_on(f.theme) then '[]' else coalesce((select public.quantity_offers(b.pricing, b.base, b.price, s.currency) from public.shop_sellable(p_slug) b where b.id = c.id), '[]') end,
    'variants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'color', v.color, 'size', v.size, 'model', v.model,
        'price', b.price, 'compareAtPrice', b.compare_at_price, 'soldOut', b.sold_out, 'stock', b.stock,
        'photo', (select m.ordinality - 1 from jsonb_array_elements(c.media) with ordinality m where v.image_id <> '' and m.value->>'id' = v.image_id limit 1),
        'offers', case when not public.offers_on(f.theme) then '[]' else public.quantity_offers(b.pricing, b.base, b.price, s.currency) end) order by v.position, v.created_at, v.id)
      from public.shop_sellable(p_slug) b join public.product_variants v on v.id = b.variant_id where b.product_id = c.id), '[]'::jsonb), 'description', c.description, 'benefits', c.benefits, 'features', c.features,
    'photos', (select jsonb_agg(jsonb_build_object('s', m.value->>'s', 'l', m.value->>'l', 'edge', coalesce(m.value->>'edge', ''), 'fade', coalesce(m.value->>'fade', '')) order by m.ordinality) from jsonb_array_elements(c.media) with ordinality m),
    'images', (select jsonb_agg(m.value->>'l' order by m.ordinality) from jsonb_array_elements(c.media) with ordinality m where m.value->>'l' <> ''))
  from public.shop_catalog(p_slug) c
  join public.products p on p.id = c.id
  join public.storefronts f on f.slug = p_slug
  join public.stores s on s.id = f.store_id
  where c.slug = p_product limit 1;
$$;

-- As in 0016, with how each photo melts into the page.
create or replace function public.public_shop_products(
  p_slug text, p_category text default '', p_search text default '', p_sort text default 'featured',
  p_page integer default 1, p_featured boolean default false, p_size integer default 24
) returns jsonb
language sql stable security definer set search_path = public as $$
  with found as (
    select c.* from public.shop_catalog(p_slug) c
    where (coalesce(p_category, '') = '' or c.category = p_category)
      and (not coalesce(p_featured, false) or c.featured)
      and position(public.shop_search_key(btrim(left(coalesce(p_search, ''), 80))) in public.shop_search_key(c.name)) > 0
  ), numbered as (
    select f.*, row_number() over (order by
      case when p_sort = 'price_asc' then f.price end asc,
      case when p_sort = 'price_desc' then f.price end desc,
      case when p_sort = 'newest' then f.added end desc,
      f.featured desc, f.place, f.added desc, f.id) as n
    from found f
  )
  select jsonb_build_object(
    'total', (select count(*) from found),
    'products', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'slug', slug, 'name', name, 'category', category, 'price', price, 'compareAtPrice', compare_at_price,
        'soldOut', sold_out, 'options', exists (select 1 from public.product_variants v where v.product_id = numbered.id),
        'image', coalesce(media->0->>'s', ''), 'edge', coalesce(media->0->>'edge', ''), 'fade', coalesce(media->0->>'fade', '')) order by n)
      from numbered
      where n > (greatest(coalesce(p_page, 1), 1) - 1)::bigint * least(greatest(coalesce(p_size, 24), 1), 48)
        and n <= greatest(coalesce(p_page, 1), 1)::bigint * least(greatest(coalesce(p_size, 24), 1), 48)), '[]'::jsonb));
$$;

-- Cards of chosen products, for a buyer's favourites.
create or replace function public.public_shop_cards(p_slug text, p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'slug', c.slug, 'name', c.name, 'category', c.category, 'price', c.price, 'compareAtPrice', c.compare_at_price,
    'soldOut', c.sold_out, 'options', exists (select 1 from public.product_variants v where v.product_id = c.id),
    'image', coalesce(c.media->0->>'s', ''), 'edge', coalesce(c.media->0->>'edge', ''), 'fade', coalesce(c.media->0->>'fade', '')) order by array_position(p_ids, c.id)), '[]')
  from public.shop_catalog(p_slug) c where c.id = any (p_ids[1:60]);
$$;

-- The one calculation, used to show a cart and to charge it ------------------------------------------------------------
-- p_lines: [{"id": product or variant, "quantity": n, "offer": "" | "also" | "addon", "host": product}].
create or replace function public.valid_cart(p_lines jsonb) returns boolean language plpgsql immutable as $$
begin
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 20 then return false; end if;
  return not exists (select 1 from jsonb_array_elements(p_lines) l
      where coalesce(l->>'id', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
         or coalesce(l->>'quantity', '') !~ '^([1-9]|10)$'
         or coalesce(l->>'offer', '') not in ('', 'also', 'addon')
         or (coalesce(l->>'offer', '') <> '' and coalesce(l->>'host', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$')
         or (l->>'offer' = 'addon' and l->>'quantity' <> '1'))
    and (select count(distinct l->>'id') = count(*) from jsonb_array_elements(p_lines) l)
    and (select count(*) filter (where l->>'offer' = 'addon') <= 1 from jsonb_array_elements(p_lines) l);
end $$;

create or replace function public.shop_quote(p_slug text, p_lines jsonb) returns jsonb
language sql stable security definer set search_path = public as $$
  with shop as (
    select f.store_id, public.offers_on(f.theme) as live, f.delivery_fee, s.currency, public.money_unit(s.currency) as unit
    from public.storefronts f join public.stores s on s.id = f.store_id and s.status = 'active'
    where f.slug = p_slug and f.status = 'published'
  ), asked as (
    select (l->>'id')::uuid as id, (l->>'quantity')::integer as quantity, coalesce(l->>'offer', '') as offer,
           case when coalesce(l->>'offer', '') <> '' then (l->>'host')::uuid end as host, n
    from jsonb_array_elements(p_lines) with ordinality as x (l, n)
  ), buyable as materialized (
    select b.* from public.shop_sellable(p_slug) b
  ), found as (
    select a.id as wanted, a.quantity, a.offer, a.host, a.n, b.*, b.price * a.quantity as normal
    from asked a left join buyable b on b.id = a.id
  ), main as (
    select product_id, sum(quantity)::integer as pieces, sum(normal) as normal, max(base) as base, (array_agg(pricing))[1] as pricing
    from found where offer <> 'addon' and id is not null group by product_id
  ), dealt as (
    -- The largest offer the number of pieces reaches. A percentage counts on every piece; a manual price takes its amount off once.
    select m.*, coalesce((
        select public.offer_price(t, m.base * (t->>'quantity')::integer, m.normal, coalesce((m.pricing->>'rounding')::numeric, 0), (select currency from shop))
        from jsonb_array_elements(coalesce(m.pricing->'quantity'->'tiers', '[]')) t
        where (select live from shop) and coalesce((m.pricing->'quantity'->>'on')::boolean, false) and (t->>'quantity')::integer <= m.pieces
        order by (t->>'quantity')::integer desc limit 1), m.normal) as total
    from main m
  ), deal as (select d.product_id, d.normal, d.base, d.pricing, case when d.total > 0 then d.total else d.normal end as total from dealt d
  ), shared as (
    -- An offer's amount is shared between its lines without losing or adding a cent.
    select f.*, d.normal as group_normal, d.total as group_total,
           sum(f.normal) over (partition by f.product_id order by f.n) as upto
    from found f join deal d on d.product_id = f.product_id where f.offer <> 'addon'
  ), priced as (
    select wanted, n, offer, host, product_id, variant_id, slug, product_name, label, name, image, quantity, price, normal, sold_out, stock,
           case when group_total = group_normal then normal
                else round(upto * group_total / group_normal / (select unit from shop)) * (select unit from shop)
                   - round((upto - normal) * group_total / group_normal / (select unit from shop)) * (select unit from shop) end as total,
           case when group_total < group_normal then 'quantity' else offer end as kind
    from shared
    union all
    select f.wanted, f.n, f.offer, f.host, f.product_id, f.variant_id, f.slug, f.product_name, f.label, f.name, f.image, f.quantity, f.price, f.normal, f.sold_out, f.stock,
           -- The extra product keeps its offer only while the product that brings it is in the order, and it is not ordered on its own too.
           (select public.offer_price(d.pricing->'addon', f.base, f.normal, coalesce((d.pricing->>'rounding')::numeric, 0), (select currency from shop))
            from deal d where d.product_id = f.host and (select live from shop) and coalesce((d.pricing->'addon'->>'on')::boolean, false)
              and d.pricing->'addon'->>'product' = f.product_id::text and not exists (select 1 from deal o where o.product_id = f.product_id)), 'addon'
    from found f where f.offer = 'addon' and f.id is not null
    union all
    select f.wanted, f.n, f.offer, f.host, null, null, null, null, null, null, null, f.quantity, null, null, true, null, null, '' from found f where f.id is null
  ), sums as (select coalesce(sum(total), 0) as goods, coalesce(sum(normal), 0) as normal from priced)
  select jsonb_build_object(
    'currency', s.currency,
    'missing', (select jsonb_agg(wanted order by n) from priced where product_id is null or sold_out or total is null),
    'short', (select jsonb_agg(wanted order by n) from priced where stock < quantity and not sold_out),
    'goods', t.goods, 'saved', t.normal - t.goods,
    'delivery', case when s.live then s.delivery_fee end,
    'total', t.goods + case when s.live then coalesce(s.delivery_fee, 0) else 0 end,
    'lines', (select coalesce(jsonb_agg(jsonb_build_object('id', wanted, 'product', product_id, 'variant', variant_id, 'slug', slug, 'name', product_name, 'label', label, 'fullName', name,
        'image', image, 'quantity', quantity, 'price', price, 'normal', normal, 'total', total, 'offer', kind, 'stock', stock,
        'host', case when kind = 'quantity' then product_id else host end, 'counted', stock is not null) order by n), '[]')
      from priced where product_id is not null and not sold_out and total is not null))
  from shop s cross join sums t;
$$;

-- What a product of the shop costs as an extra, one entry per choice. Used by the form and by the offer after the order.
create or replace function public.extra_choices(p_slug text, p_rule jsonb, p_rounding numeric, p_currency text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('product', min(b.product_id::text), 'name', min(b.product_name), 'slug', min(b.slug), 'image', (array_agg(b.image order by b.sold_out, b.place, b.id))[1],
    'labels', (array_agg(p.option_labels))[1],
    'choices', jsonb_agg(jsonb_build_object('id', b.id, 'label', b.label, 'image', b.image, 'normal', b.price, 'soldOut', b.sold_out,
      'price', public.offer_price(p_rule, b.base, b.price, p_rounding, p_currency)) order by b.place, b.id))
  from public.shop_sellable(p_slug) b join public.products p on p.id = b.product_id
  where b.product_id::text = p_rule->>'product'
  having bool_or(not b.sold_out);
$$;

create or replace function public.public_shop_quote(p_slug text, p_lines jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q jsonb; mains uuid[]; h record; extra jsonb;
begin
  if not public.valid_cart(p_lines) then return jsonb_build_object('error', 'invalid_cart'); end if;
  q := public.shop_quote(p_slug, p_lines);
  if q is null then return jsonb_build_object('error', 'page_unavailable'); end if;
  if not exists (select 1 from public.storefronts where slug = p_slug and public.offers_on(theme)) then return q; end if;
  select array_agg((l->>'product')::uuid order by n) into mains from jsonb_array_elements(q->'lines') with ordinality x (l, n) where l->>'offer' <> 'addon';
  for h in select b.product_id, b.pricing from unnest(mains) with ordinality m (id, n)
           join lateral (select * from public.shop_sellable(p_slug) where product_id = m.id limit 1) b on true order by m.n loop
    if coalesce((h.pricing->'addon'->>'on')::boolean, false) and (h.pricing->'addon'->>'product')::uuid <> all (mains) then
      extra := public.extra_choices(p_slug, h.pricing->'addon', coalesce((h.pricing->>'rounding')::numeric, 0), q->>'currency');
      if extra is not null then q := q || jsonb_build_object('addon', extra || jsonb_build_object('host', h.product_id)); exit; end if;
    end if;
  end loop;
  return q || jsonb_build_object('also', coalesce((
    select jsonb_agg(card order by o) from (
      select distinct on (c.id) jsonb_build_object('id', c.id, 'host', m.id, 'slug', c.slug, 'name', c.name, 'price', c.price, 'image', coalesce(c.media->0->>'s', ''),
               'options', exists (select 1 from public.product_variants v where v.product_id = c.id)) as card, m.n * 10 + w.n as o
      from unnest(mains) with ordinality m (id, n)
      join lateral (select pricing from public.shop_sellable(p_slug) where product_id = m.id limit 1) b on coalesce((b.pricing->'also'->>'on')::boolean, false)
      cross join lateral jsonb_array_elements_text(coalesce(b.pricing->'also'->'products', '[]')) with ordinality w (id, n)
      join public.shop_catalog(p_slug) c on c.id = w.id::uuid and not c.sold_out and c.id <> all (mains)
      order by c.id, m.n, w.n) x
  ), '[]'));
end $$;

-- The shop checkout of 0016 (renamed by 0017), with the calculation above. Its protections are unchanged. --------------
create or replace function public.place_store_order_checked(
  p_slug text, p_lines jsonb, p_total numeric, p_name text, p_phone text, p_city text, p_address text, p_note text,
  p_request uuid, p_token text, p_trap text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  shop record;
  placed public.orders;
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_name text := btrim(coalesce(p_name, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_address text := btrim(coalesce(p_address, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_ip text := coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', '');
  v_hash text := '';
  v_bucket text;
  v_flags text[] := '{}';
  issued bigint;
  age bigint;
  quote jsonb;
  lines jsonb;
  n_lines integer;
  n_items integer;
  v_total numeric;
begin
  select f.store_id, f.owner_id, f.theme, s.currency into shop
  from public.storefronts f join public.stores s on s.id = f.store_id and s.status = 'active'
  where f.slug = p_slug and f.status = 'published';
  if not found then return jsonb_build_object('error', 'page_unavailable'); end if;

  -- The same lock as the landing page checkout: one order at a time per merchant, so the counts below are exact.
  perform pg_advisory_xact_lock(hashtext('checkout:' || shop.owner_id::text));

  if v_ip <> '' then
    select encode(sha256(convert_to(secret || v_ip, 'UTF8')), 'hex') into v_hash from public.checkout_secret;
    v_bucket := v_hash || ':store:' || p_slug;
    if (select coalesce(sum(n), 0) from public.checkout_failures
        where bucket = v_bucket and minute > now() - interval '1 hour') >= 30
    then return jsonb_build_object('error', 'too_many_attempts'); end if;
  end if;

  begin
    if coalesce(p_trap, '') <> '' then raise exception 'rejected'; end if;
    if coalesce(p_token, '') !~ '^[0-9]{1,12}\.[0-9a-f]{64}$' then raise exception 'expired'; end if;
    issued := split_part(p_token, '.', 1)::bigint;
    if split_part(p_token, '.', 2) <> public.checkout_signature('store:' || p_slug, issued) then raise exception 'expired'; end if;
    age := floor(extract(epoch from now()))::bigint - issued;
    if age < 3 then raise exception 'too_fast'; end if;
    if age > 86400 then raise exception 'expired'; end if;

    -- The same form sent again after a lost reply: the same order, whatever has changed since.
    select * into placed from public.orders
    where id = p_request and owner_id = shop.owner_id and store_id = shop.store_id and channel = 'store';
    if found then return jsonb_build_object('id', placed.id, 'reference', placed.reference, 'total', placed.total, 'currency', placed.currency); end if;

    if char_length(v_name) not between 2 and 120 then raise exception 'invalid_name'; end if;
    if coalesce(p_phone, '') !~ '^[0-9+() .-]{6,30}$' or char_length(digits) not between 6 and 15
       or digits ~ '^(.)\1*$' then raise exception 'invalid_phone'; end if;
    if char_length(v_city) not between 2 and 80 then raise exception 'invalid_city'; end if;
    if char_length(v_address) not between 3 and 300 then raise exception 'invalid_address'; end if;
    if char_length(v_note) > 500 then raise exception 'invalid_note'; end if;
    if p_request is null or not public.valid_cart(p_lines) then raise exception 'invalid_cart'; end if;

    quote := public.shop_quote(p_slug, p_lines);
    lines := quote->'lines';
    v_total := (quote->>'total')::numeric;
    select count(*), sum((l->>'quantity')::integer) into n_lines, n_items from jsonb_array_elements(lines) l;
    -- Not a failed attempt by the buyer, so these are answered and never counted against them.
    if quote->'missing' <> 'null' then return jsonb_build_object('error', 'unavailable', 'ids', quote->'missing'); end if;
    if p_total is distinct from v_total then return jsonb_build_object('error', 'price_changed', 'total', v_total); end if;
    if (quote->>'goods')::numeric <= 0 then return jsonb_build_object('error', 'zero_total'); end if;

    -- The same cart filled in again a few minutes later: one order. What was added after ordering does not count.
    select o.* into placed from public.orders o
    cross join lateral (select count(*) filter (where i.offer <> 'after') as n, coalesce(sum(i.quantity) filter (where i.offer = 'after'), 0) as more,
                               coalesce(sum(i.line_total) filter (where i.offer = 'after'), 0) as cost
                        from public.order_items i where i.order_id = o.id) a
    where o.store_id = shop.store_id and o.channel = 'store' and o.status = 'pending'
      and o.created_at > now() - interval '10 minutes' and o.items - a.more = n_items and o.total - a.cost = v_total and a.n = n_lines
      and lower(o.address) = lower(v_address) and regexp_replace(o.customer_contact, '[^0-9]', '', 'g') = digits
      and not exists (select 1 from jsonb_array_elements(p_lines) l where not exists (
        select 1 from public.order_items i where i.order_id = o.id and i.offer <> 'after' and coalesce(i.variant_id, i.product_id) = (l->>'id')::uuid and i.quantity = (l->>'quantity')::integer))
    order by o.created_at desc limit 1;
    if found then return jsonb_build_object('id', placed.id, 'reference', placed.reference, 'total', placed.total, 'currency', placed.currency); end if;
    -- Asked after the check above: the same cart sent twice may have taken the last pieces itself.
    if quote->'short' <> 'null' then return jsonb_build_object('error', 'not_enough', 'ids', quote->'short'); end if;

    if (select count(*) from public.orders where store_id = shop.store_id and channel = 'store' and created_at > now() - interval '1 hour'
          and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits) >= 3
       or (select count(*) from public.orders where owner_id = shop.owner_id and source = 'checkout'
          and created_at > now() - interval '1 day' and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits) >= 8
       or (v_hash <> '' and (select count(*) from public.orders where store_id = shop.store_id and channel = 'store' and ip_hash = v_hash
          and created_at > now() - interval '1 hour') >= 30)
       or (v_hash <> '' and (select count(*) from public.orders where owner_id = shop.owner_id and ip_hash = v_hash
          and created_at > now() - interval '1 day') >= 40)
       or (select count(*) from public.orders where store_id = shop.store_id and channel = 'store' and created_at > now() - interval '1 hour') >= 100
    then raise exception 'too_many_orders'; end if;

    -- Suspicious orders are still accepted, and marked for the merchant to check.
    if exists (select 1 from public.orders where owner_id = shop.owner_id and created_at > now() - interval '1 day'
                 and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits)
    then v_flags := v_flags || 'repeat_phone'::text; end if;
    if concat_ws(' ', v_name, v_city, v_address, v_note) ~* '(https?://|www\.|<a )' then v_flags := v_flags || 'link_in_text'::text; end if;
    if age < 8 then v_flags := v_flags || 'very_fast'::text; end if;
    if v_hash <> '' and (select count(*) from public.orders where owner_id = shop.owner_id and ip_hash = v_hash
          and created_at > now() - interval '1 day') >= 3
    then v_flags := v_flags || 'same_network'::text; end if;
    if char_length(digits) >= 8 and (position(right(digits, 7) in '01234567890123456') > 0
         or position(right(digits, 7) in '98765432109876543') > 0)
    then v_flags := v_flags || 'odd_phone'::text; end if;

    insert into public.orders (id, owner_id, store_id, channel, product_name, reference, customer_name, customer_contact,
                               city, address, note, items, total, delivery_fee, currency, source, flags, ip_hash)
    values (p_request, shop.owner_id, shop.store_id, 'store',
            -- A themed shop names every product and choice, so the list, the call, WhatsApp and the export all show them.
            case when public.offers_on(shop.theme) then public.order_line_names(lines)
                 else (lines->0->>'fullName') || case when n_lines > 1 then ' + ' || (n_lines - 1) || ' more' else '' end end,
            'SH-' || upper(substr(md5(p_request::text), 1, 8)), v_name, btrim(p_phone), v_city, v_address, v_note,
            n_items, v_total, coalesce((quote->>'delivery')::numeric, 0), shop.currency, 'checkout', v_flags, v_hash)
    returning * into placed;
    insert into public.order_items (order_id, owner_id, product_id, variant_id, name, unit_price, normal_price, line_total, quantity, position, offer, offer_host, stock_held)
    select placed.id, shop.owner_id, (l->>'product')::uuid, (l->>'variant')::uuid, l->>'fullName', round((l->>'total')::numeric / (l->>'quantity')::integer, 2), (l->>'price')::numeric,
           (l->>'total')::numeric, (l->>'quantity')::integer, n, l->>'offer', (l->>'host')::uuid, (l->>'counted')::boolean
    from jsonb_array_elements(lines) with ordinality as x (l, n);
    perform public.move_order_stock(placed.id, -1);
  exception when raise_exception then
    if v_hash <> '' and sqlerrm <> 'too_fast' then
      insert into public.checkout_failures (bucket) values (v_bucket)
      on conflict (bucket, minute) do update set n = public.checkout_failures.n + 1;
      delete from public.checkout_failures where minute < now() - interval '2 days';
    end if;
    return jsonb_build_object('error', sqlerrm);
  end;

  -- The scrambled network address is only needed for the limits above, so it is not kept.
  update public.orders set ip_hash = ''
  where owner_id = shop.owner_id and ip_hash <> '' and created_at < now() - interval '2 days';
  return jsonb_build_object('id', placed.id, 'reference', placed.reference, 'total', placed.total, 'currency', placed.currency);
end $$;

-- "2 × Sérum – 30 ml + Gel visage"
create or replace function public.order_line_names(p_lines jsonb) returns text language sql immutable as $$
  select left(string_agg(case when (l->>'quantity')::integer > 1 then (l->>'quantity') || ' × ' else '' end || (l->>'fullName'), ' + ' order by n), 300)
  from jsonb_array_elements(p_lines) with ordinality x (l, n);
$$;

-- The offer after the order ------------------------------------------------------------------------------------------
-- The order's own id is the key: 128 random bits that only the buyer who placed it has.
create or replace function public.after_offer_of(p_slug text, p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o public.orders; h record; extra jsonb;
begin
  select x.* into o from public.orders x join public.storefronts f on f.store_id = x.store_id and f.slug = p_slug and f.status = 'published' and (f.theme <> '' or x.page_id is not null)
  where x.id = p_order and x.channel = 'store' and x.status = 'pending' and x.after_offer in ('', 'shown') and x.created_at > now() - interval '30 minutes';
  if not found then return null; end if;
  for h in select i.product_id, b.pricing from public.order_items i
           join lateral (select pricing from public.shop_sellable(p_slug) where product_id = i.product_id limit 1) b on true
           where i.order_id = o.id and i.offer <> 'addon' order by i.position loop
    if coalesce((h.pricing->'after'->>'on')::boolean, false)
       and not exists (select 1 from public.order_items i where i.order_id = o.id and i.product_id::text = h.pricing->'after'->>'product') then
      extra := public.extra_choices(p_slug, h.pricing->'after', coalesce((h.pricing->>'rounding')::numeric, 0), o.currency);
      if extra is not null then return extra || jsonb_build_object('host', h.product_id, 'orderTotal', o.total, 'currency', o.currency); end if;
    end if;
  end loop;
  return null;
end $$;

create or replace function public.count_offer_view(p_slug text, p_product uuid, p_kind text) returns void
language sql security definer set search_path = public as $$
  insert into public.offer_views (store_id, owner_id, product_id, kind, shown)
  select f.store_id, f.owner_id, sp.product_id, p_kind, 1 from public.storefronts f join public.store_products sp on sp.store_id = f.store_id and sp.product_id = p_product
  where f.slug = p_slug and f.status = 'published' and coalesce((sp.pricing->p_kind->>'on')::boolean, false)
  on conflict (store_id, product_id, kind) do update set shown = public.offer_views.shown + 1;
$$;
create or replace function public.note_offer_view(p_slug text, p_product uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- The offer after an order counts itself, once per order.
  if p_kind in ('quantity', 'addon', 'also') then perform public.count_offer_view(p_slug, p_product, p_kind); end if;
end $$;

create or replace function public.public_after_offer(p_slug text, p_order uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare offer jsonb := public.after_offer_of(p_slug, p_order);
begin
  if offer is null then return null; end if;
  perform set_config('storavid.adding', p_order::text, true);
  update public.orders set after_offer = 'shown' where id = p_order and after_offer = '';
  if found then perform public.count_offer_view(p_slug, (offer->>'host')::uuid, 'after'); end if;
  perform set_config('storavid.adding', '', true);
  return offer;
end $$;

-- p_id is the choice, or null for "no thank you". p_price is what the buyer saw.
create or replace function public.answer_after_offer(p_slug text, p_order uuid, p_id uuid, p_price numeric) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders; offer jsonb; pick jsonb; b record;
begin
  perform pg_advisory_xact_lock(hashtext('checkout:' || f.owner_id::text)) from public.storefronts f where f.slug = p_slug;
  select x.* into o from public.orders x join public.storefronts f on f.store_id = x.store_id and f.slug = p_slug where x.id = p_order and x.channel = 'store' for update of x;
  if not found then return jsonb_build_object('error', 'page_unavailable'); end if;
  -- A second tap, or the back button: the answer already given stands.
  if o.after_offer in ('yes', 'no') then return jsonb_build_object('added', o.after_offer = 'yes', 'total', o.total, 'currency', o.currency, 'reference', o.reference); end if;
  perform set_config('storavid.adding', o.id::text, true);
  if p_id is null then
    update public.orders set after_offer = 'no' where id = o.id;
    perform set_config('storavid.adding', '', true);
    return jsonb_build_object('added', false, 'total', o.total, 'currency', o.currency, 'reference', o.reference);
  end if;
  offer := public.after_offer_of(p_slug, p_order);
  if offer is null then return jsonb_build_object('error', 'expired'); end if;
  select c into pick from jsonb_array_elements(offer->'choices') c where c->>'id' = p_id::text and not (c->>'soldOut')::boolean;
  if pick is null then return jsonb_build_object('error', 'unavailable'); end if;
  if p_price is distinct from (pick->>'price')::numeric then return jsonb_build_object('error', 'price_changed'); end if;
  select * into b from public.shop_sellable(p_slug) where id = p_id;
  insert into public.order_items (order_id, owner_id, product_id, variant_id, name, unit_price, normal_price, line_total, quantity, position, offer, offer_host, stock_held)
  values (o.id, o.owner_id, b.product_id, b.variant_id, b.name, p_price, b.price, p_price, 1, (select coalesce(max(position), 0) + 1 from public.order_items where order_id = o.id), 'after', (offer->>'host')::uuid, b.stock is not null);
  if b.variant_id is not null then update public.product_variants set stock = greatest(0, stock - 1) where id = b.variant_id and stock is not null;
  else update public.products set stock = greatest(0, stock - 1) where id = b.product_id and stock is not null; end if;
  update public.orders set after_offer = 'yes', items = items + 1, total = total + p_price, product_name = left(product_name || ' + ' || b.name, 300) where id = o.id returning * into o;
  perform set_config('storavid.adding', '', true);
  return jsonb_build_object('added', true, 'total', o.total, 'currency', o.currency, 'reference', o.reference);
end $$;

-- How each offer does, for its merchant. Two currencies are never added together; cancelled and returned orders do not count.
create or replace function public.offer_stats(p_store uuid) returns jsonb
language sql stable set search_path = public as $$
  with taken as (
    select i.offer_host as product_id, i.offer as kind, o.currency, o.id,
           sum(i.line_total) - case when i.offer = 'quantity' then min(i.normal_price) else 0 end as revenue
    from public.order_items i join public.orders o on o.id = i.order_id
    where o.store_id = p_store and i.offer <> '' and i.offer_host is not null and o.status not in ('cancelled', 'returned', 'refunded')
    group by 1, 2, 3, o.id
  ), totals as (select product_id, kind, currency, count(*) as accepted, sum(revenue) as revenue from taken group by 1, 2, 3)
  select coalesce(jsonb_agg(jsonb_build_object('productId', coalesce(t.product_id, v.product_id), 'kind', coalesce(t.kind, v.kind), 'shown', coalesce(v.shown, 0),
    'accepted', coalesce(t.accepted, 0), 'revenue', coalesce(t.revenue, 0), 'currency', t.currency)), '[]')
  from totals t full join (select * from public.offer_views where store_id = p_store) v on v.product_id = t.product_id and v.kind = t.kind;
$$;

-- Landing pages ------------------------------------------------------------------------------------------------------
-- '' is a page from before: it keeps its address, its text, its price and its design. The new kinds sell at the shop's price.
alter table public.landing_pages add column if not exists template text not null default '' check (template in ('', 'routine', 'choix', 'demonstration'));
alter table public.landing_pages add column if not exists style text not null default 'pousse' check (style in ('seve', 'velours', 'bazar', 'nid', 'pousse', 'peche', 'affiche'));
-- Short videos of landing pages: public like the photos, small enough for a phone on a slow line.
insert into storage.buckets (id, name, public) values ('store-videos', 'store-videos', true) on conflict (id) do nothing;
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['video/mp4', 'video/webm', 'image/gif'] where id = 'store-videos';
drop policy if exists "store_videos_select_own" on storage.objects;
create policy "store_videos_select_own" on storage.objects for select to authenticated using (bucket_id = 'store-videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "store_videos_insert_own" on storage.objects;
create policy "store_videos_insert_own" on storage.objects for insert to authenticated with check (bucket_id = 'store-videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "store_videos_delete_own" on storage.objects;
create policy "store_videos_delete_own" on storage.objects for delete to authenticated using (bucket_id = 'store-videos' and (storage.foldername(name))[1] = auth.uid()::text);
create or replace function public.valid_picture(p text) returns boolean language sql immutable as $$
  select coalesce(p, '') ~ '^([A-Za-z0-9_-]{1,80}|lib:[a-z-]{1,40}|[0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200})?$';
$$;
create or replace function public.valid_blocks(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 20 and length(p::text) <= 40000 and not exists (
    select 1 from jsonb_array_elements(p) b where jsonb_typeof(b) <> 'object'
      or coalesce(b->>'type', '') not in ('hero', 'compare', 'show', 'reviews', 'offers', 'form', 'more', 'steps', 'foryou', 'imagine', 'benefits', 'choice', 'box')
      or coalesce(b->>'id', '') !~ '^[A-Za-z0-9-]{1,40}$' or char_length(coalesce(b->>'title', '')) > 120 or char_length(coalesce(b->>'text', '')) > 1000
      or char_length(coalesce(b->>'button', '')) > 30 or jsonb_typeof(coalesce(b->'items', '[]')) <> 'array' or jsonb_array_length(coalesce(b->'items', '[]')) > 12
      -- A video is a file of the public video folder, with how long it lasts.
      or coalesce(b->>'video', '') !~ '^([0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200}[.](mp4|webm|gif))?$' or coalesce(b->>'seconds', '0') !~ '^[0-9]{1,3}$' or char_length(coalesce(b->>'shows', '')) > 60
      -- A picture is one of the product's photos, one from STORAVID's library, or a file of the public folder: never another address.
      or not public.valid_picture(b->>'photo') or exists (select 1 from jsonb_array_elements(coalesce(b->'items', '[]')) i where not public.valid_picture(i->>'photo')));
$$;
alter table public.landing_pages add column if not exists blocks jsonb not null default '[]' check (public.valid_blocks(blocks));
-- How the page speaks: {"tu": true, "we": true}. Without them, "vous" and "je".
alter table public.landing_pages add column if not exists voice jsonb not null default '{}'
  check (jsonb_typeof(voice) = 'object' and voice - 'tu' - 'we' = '{}' and jsonb_typeof(coalesce(voice->'tu', 'false')) = 'boolean' and jsonb_typeof(coalesce(voice->'we', 'false')) = 'boolean');
-- The colours worked out from the product, kept with the page: nothing is computed on a buyer's phone. Only plain colours are accepted.
create or replace function public.valid_tokens(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object' and not exists (select 1 from jsonb_each_text(p) t where t.key !~ '^[a-zA-Z0-9]{1,20}$' or coalesce(t.value, '') !~ '^#[0-9a-f]{6}$');
$$;
create or replace function public.valid_palette(p jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object' and length(p::text) <= 12000 and p - 'source' - 'color' - 'mood' - 'tokens' - 'byColor' = '{}'
    and coalesce(p->>'source', 'theme') in ('auto', 'hand', 'theme') and coalesce(p->>'mood', 'soft') in ('soft', 'vivid', 'deep') and coalesce(p->>'color', '#000000') ~ '^#[0-9a-f]{6}$'
    and public.valid_tokens(coalesce(p->'tokens', '{}')) and not exists (select 1 from jsonb_each(coalesce(p->'byColor', '{}')) c where char_length(c.key) > 40 or not public.valid_tokens(c.value));
$$;
alter table public.landing_pages add column if not exists palette jsonb not null default '{}' check (public.valid_palette(palette));
-- Photos with their plain background taken away, by photo id.
alter table public.landing_pages add column if not exists cutouts jsonb not null default '{}'
  check (jsonb_typeof(cutouts) = 'object' and length(cutouts::text) <= 6000);
alter table public.landing_pages add column if not exists share_title text not null default '' check (char_length(share_title) <= 120);
-- One of the product's photos, by its id. Empty means the first one.
alter table public.landing_pages add column if not exists share_photo text not null default '' check (char_length(share_photo) <= 80);

-- What the AI proposed for this page, kept so it is never asked twice, and where its stock photos come from. Buyers never receive either.
alter table public.landing_pages add column if not exists proposal jsonb check (proposal is null or (jsonb_typeof(proposal) = 'object' and length(proposal::text) <= 20000));
alter table public.landing_pages add column if not exists credits jsonb not null default '{}' check (jsonb_typeof(credits) = 'object' and length(credits::text) <= 8000);
-- Searches in the free photo libraries, kept 24 hours as they ask. Only the server reads and writes them.
create table if not exists public.photo_searches (
  query text not null check (char_length(query) between 2 and 60),
  page integer not null check (page between 1 and 5),
  results jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (query, page)
);
alter table public.photo_searches enable row level security;
revoke all on public.photo_searches from anon, authenticated;
grant all on public.photo_searches to service_role;
create or replace function public.keep_photo_search(p_query text, p_page integer, p_results jsonb) returns void language sql set search_path = public as $$
  delete from public.photo_searches where fetched_at < now() - interval '24 hours';
  insert into public.photo_searches (query, page, results) values (p_query, p_page, p_results) on conflict (query, page) do update set results = excluded.results, fetched_at = now();
$$;
revoke all on function public.keep_photo_search(text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.keep_photo_search(text, integer, jsonb) to service_role;

create or replace function public.check_landing() returns trigger language plpgsql set search_path = public as $$
begin
  -- {"photo id": {"path": file, "ratio": n, "box": [4 percents], "foot": [2 percents]}}: the cut-out, and where its product is and stands.
  if exists (select 1 from jsonb_each(new.cutouts) c where jsonb_typeof(c.value) <> 'object' or coalesce(c.value->>'path', '') !~ '^[0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200}$'
      or c.value - 'path' - 'ratio' - 'box' - 'foot' <> '{}' or concat(c.value->>'ratio', c.value->>'box', c.value->>'foot') !~ '^[0-9., \[\]]{5,80}$') then raise exception 'bad_picture'; end if;
  if new.template <> '' and new.status = 'published' then
    if not exists (select 1 from jsonb_array_elements(new.blocks) b where b->>'type' = 'form' and not coalesce((b->>'hidden')::boolean, false)) then raise exception 'form_required'; end if;
    if not exists (select 1 from public.storefronts f join public.stores s on s.id = f.store_id and s.status = 'active'
                   join public.store_products sp on sp.store_id = f.store_id and sp.product_id = new.product_id and sp.visible
                   join public.products p on p.id = sp.product_id and p.status = 'active'
                   where f.store_id = new.store_id and f.status = 'published' and public.store_price(sp, p, s.currency) is not null)
    then raise exception 'shop_required'; end if;
  end if;
  return new;
end $$;
drop trigger if exists landing_pages_check on public.landing_pages;
create trigger landing_pages_check before insert or update on public.landing_pages for each row execute function public.check_landing();

-- Notes which page this request is about, for offers_on and for the order. Null when the page is not a published new one.
create or replace function public.enter_page(p_page text) returns public.landing_pages language plpgsql security definer set search_path = public as $$
declare l public.landing_pages;
begin
  select x.* into l from public.landing_pages x where x.slug = p_page and x.status = 'published' and x.template <> '';
  perform set_config('storavid.page', coalesce(l.id::text, ''), true);
  return l;
end $$;
create or replace function public.page_shop(p_store uuid) returns text language sql stable security definer set search_path = public as $$
  select slug from public.storefronts where store_id = p_store and status = 'published';
$$;

-- Real reviews. One comes from a link that only the buyer of a delivered order has; the other kind is added by the merchant with the
-- buyer's consent, and never says "delivered order". Nobody can change a buyer's words, only hide them.
alter table public.orders add column if not exists review_key uuid unique;
-- The button that opened the order form on a landing page.
alter table public.orders add column if not exists order_button text not null default '' check (order_button in ('', 'hero', 'compare', 'show', 'bar', 'form', 'other'));
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null,
  order_id uuid unique references public.orders (id) on delete set null,
  source text not null default 'hand' check (source in ('link', 'hand')),
  rating integer not null check (rating between 1 and 5),
  body text not null check (char_length(btrim(body)) between 2 and 600),
  first_name text not null check (char_length(btrim(first_name)) between 1 and 40 and first_name !~ '[0-9]{4}'),
  city text not null default '' check (char_length(city) <= 80 and city !~ '[0-9]{4}'),
  consent boolean not null default false check (consent),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (product_id, owner_id) references public.products (id, owner_id) on delete cascade
);
create index if not exists reviews_product_idx on public.reviews (product_id, created_at desc);
alter table public.reviews enable row level security;
drop policy if exists reviews_read on public.reviews;
create policy reviews_read on public.reviews for select to authenticated using (owner_id = auth.uid());
drop policy if exists reviews_add on public.reviews;
create policy reviews_add on public.reviews for insert to authenticated with check (owner_id = auth.uid() and source = 'hand' and order_id is null);
drop policy if exists reviews_hide on public.reviews;
create policy reviews_hide on public.reviews for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to authenticated;
grant insert (product_id, rating, body, first_name, city, consent) on public.reviews to authenticated;
grant update (hidden) on public.reviews to authenticated;
grant all on public.reviews to service_role;

-- The link for one delivered order of the signed-in merchant. Always the same one.
create or replace function public.review_link(p_order uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare k uuid;
begin
  update public.orders set review_key = coalesce(review_key, gen_random_uuid()) where id = p_order and owner_id = auth.uid() and status = 'delivered' returning review_key into k;
  return k;
end $$;
create or replace function public.review_products(p_order public.orders) returns table (id uuid, name text, place integer) language sql stable security definer set search_path = public as $$
  select p.id, p.name, min(i.position) from public.order_items i join public.products p on p.id = i.product_id where i.order_id = p_order.id group by p.id, p.name
  union all
  select p.id, p.name, 0 from public.landing_pages l join public.products p on p.id = l.product_id where l.id = p_order.page_id and p_order.channel = '';
$$;
create or replace function public.public_review(p_key uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('shop', coalesce(s.name, ''), 'language', coalesce(f.language, 'fr'), 'done', exists (select 1 from public.reviews r where r.order_id = o.id),
    'firstName', left(split_part(btrim(o.customer_name), ' ', 1), 40), 'city', o.city,
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.place) from public.review_products(o) x), '[]'))
  from public.orders o left join public.stores s on s.id = o.store_id left join public.storefronts f on f.store_id = o.store_id where o.review_key = p_key and o.status = 'delivered';
$$;
create or replace function public.leave_review(p_key uuid, p_product uuid, p_rating integer, p_body text, p_name text, p_city text, p_consent boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where review_key = p_key and status = 'delivered' for update;
  if not found or not exists (select 1 from public.review_products(o) x where x.id = p_product) then return jsonb_build_object('error', 'closed'); end if;
  if exists (select 1 from public.reviews where order_id = o.id) then return jsonb_build_object('done', true); end if;
  if not coalesce(p_consent, false) then return jsonb_build_object('error', 'consent'); end if;
  insert into public.reviews (owner_id, product_id, order_id, source, rating, body, first_name, city, consent)
  values (o.owner_id, p_product, o.id, 'link', p_rating, btrim(p_body), btrim(p_name), btrim(coalesce(p_city, '')), true);
  return jsonb_build_object('done', true);
exception when check_violation or not_null_violation then return jsonb_build_object('error', 'invalid');
end $$;
-- The average counts every review, hidden ones too, so hiding a bad one never lifts the score. Shown from five.
create or replace function public.product_reviews(p_product uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rating', (select case when count(*) >= 5 then jsonb_build_object('average', round(avg(rating), 1), 'count', count(*)) end from public.reviews where product_id = p_product),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'rating', rating, 'body', body, 'name', first_name, 'city', city, 'delivered', source = 'link') order by (source = 'link') desc, created_at desc)
                      from (select * from public.reviews where product_id = p_product and not hidden order by (source = 'link') desc, created_at desc limit 8) r), '[]'));
$$;

create or replace function public.public_landing(p_page text) returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.landing_pages := public.enter_page(p_page); shop text; product jsonb; photos jsonb;
begin
  if l.id is null then return null; end if;
  shop := public.page_shop(l.store_id);
  select public.public_shop_product(shop, p.slug) into product from public.products p where p.id = l.product_id;
  if product is null then return null; end if;
  -- Photos are named by their id in the blocks; buyers get their public addresses.
  select coalesce(jsonb_object_agg(m->>'id', m - 'id'), '{}') into photos
  from public.store_products sp cross join lateral jsonb_array_elements(sp.media) m where sp.store_id = l.store_id and sp.product_id = l.product_id;
  return jsonb_build_object('slug', l.slug, 'template', l.template, 'style', l.style, 'language', l.language, 'title', l.title,
    'shareTitle', coalesce(nullif(l.share_title, ''), l.title), 'sharePhoto', coalesce(photos->l.share_photo->>'l', product->'images'->>0, ''),
    'voice', l.voice, 'palette', l.palette, 'cutouts', l.cutouts, 'reviews', public.product_reviews(l.product_id),
    'blocks', (select coalesce(jsonb_agg(b - 'hidden' order by n), '[]') from jsonb_array_elements(l.blocks) with ordinality x (b, n) where not coalesce((b->>'hidden')::boolean, false)),
    'photos', photos, 'product', product, 'shop', public.public_shop(shop));
end $$;
create or replace function public.public_page_quote(p_page text, p_lines jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.landing_pages := public.enter_page(p_page);
begin
  if l.id is null then return jsonb_build_object('error', 'page_unavailable'); end if;
  return public.public_shop_quote(public.page_shop(l.store_id), p_lines);
end $$;
create or replace function public.place_page_order(
  p_page text, p_lines jsonb, p_total numeric, p_name text, p_phone text, p_city text, p_address text, p_note text, p_request uuid, p_token text, p_trap text, p_source jsonb default null, p_button text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.landing_pages := public.enter_page(p_page); own integer;
begin
  if l.id is null then return jsonb_build_object('error', 'page_unavailable'); end if;
  -- This page sells its own product, and at most the extra offered with it.
  select count(*) into own from jsonb_array_elements(case when jsonb_typeof(p_lines) = 'array' then p_lines else '[]' end) x
  where coalesce(x->>'offer', '') <> 'addon' and x->>'id' <> l.product_id::text
    and not exists (select 1 from public.product_variants v where v.product_id = l.product_id and v.id::text = x->>'id');
  if own > 0 then return jsonb_build_object('error', 'invalid_cart'); end if;
  perform set_config('storavid.button', case when p_button in ('hero', 'compare', 'show', 'bar', 'form') then p_button else 'other' end, true);
  return public.place_store_order(public.page_shop(l.store_id), p_lines, p_total, p_name, p_phone, p_city, p_address, p_note, p_request, p_token, p_trap, p_source);
end $$;
create or replace function public.keep_order_page() returns trigger language plpgsql as $$
begin
  new.page_id := current_setting('storavid.page', true)::uuid;
  new.order_button := coalesce(current_setting('storavid.button', true), '');
  return new;
end $$;
drop trigger if exists orders_page on public.orders;
create trigger orders_page before insert on public.orders for each row
when (new.channel = 'store' and coalesce(current_setting('storavid.page', true), '') <> '') execute function public.keep_order_page();

-- The checkout of the earlier pages does not serve the new ones, whose price is the shop's.
create or replace function public.place_cod_order(
  p_slug text, p_name text, p_phone text, p_city text, p_address text, p_quantity integer, p_note text, p_request uuid, p_token text, p_trap text, p_source jsonb default null
) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.landing_pages where slug = p_slug and template <> '') then return jsonb_build_object('error', 'page_unavailable'); end if;
  perform public.note_order_source(p_source);
  return public.place_cod_order_checked(p_slug, p_name, p_phone, p_city, p_address, p_quantity, p_note, p_request, p_token, p_trap);
end $$;

-- Visits, added up per day and ad. Nobody is identified.
create table if not exists public.page_visits (
  page_id uuid not null,
  owner_id uuid not null,
  day date not null default current_date,
  ad_source text not null default '' check (char_length(ad_source) <= 120),
  visits integer not null default 0,
  primary key (page_id, day, ad_source),
  foreign key (page_id, owner_id) references public.landing_pages (id, owner_id) on delete cascade
);
alter table public.page_visits enable row level security;
drop policy if exists page_visits_read on public.page_visits;
create policy page_visits_read on public.page_visits for select to authenticated using (owner_id = auth.uid());
revoke all on public.page_visits from anon, authenticated;
grant select on public.page_visits to authenticated;
grant all on public.page_visits to service_role;
create or replace function public.note_page_visit(p_page text, p_ad text) returns void language sql security definer set search_path = public as $$
  -- At most 50 different sources a day are kept apart, so a strange link cannot fill the table.
  insert into public.page_visits (page_id, owner_id, ad_source, visits)
  select l.id, l.owner_id, case when (select count(*) from public.page_visits v where v.page_id = l.id and v.day = current_date) < 50
    or exists (select 1 from public.page_visits v where v.page_id = l.id and v.day = current_date and v.ad_source = left(btrim(coalesce(p_ad, '')), 120)) then left(btrim(coalesce(p_ad, '')), 120) else '' end, 1
  from public.landing_pages l where l.slug = p_page and l.status = 'published'
  on conflict (page_id, day, ad_source) do update set visits = public.page_visits.visits + 1;
$$;
-- How far visitors read and which button opened the form, added up. Nobody is identified.
create table if not exists public.page_events (
  page_id uuid not null,
  owner_id uuid not null,
  kind text not null check (kind in ('left', 'opened')),
  key text not null check (key in ('hero', 'compare', 'show', 'reviews', 'offers', 'form', 'more', 'steps', 'foryou', 'imagine', 'benefits', 'choice', 'box', 'end', 'bar')),
  n integer not null default 0,
  primary key (page_id, kind, key),
  foreign key (page_id, owner_id) references public.landing_pages (id, owner_id) on delete cascade
);
alter table public.page_events enable row level security;
drop policy if exists page_events_read on public.page_events;
create policy page_events_read on public.page_events for select to authenticated using (owner_id = auth.uid());
revoke all on public.page_events from anon, authenticated;
grant select on public.page_events to authenticated;
grant all on public.page_events to service_role;
create or replace function public.note_page_event(p_page text, p_kind text, p_key text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.page_events (page_id, owner_id, kind, key, n) select l.id, l.owner_id, p_kind, p_key, 1 from public.landing_pages l where l.slug = p_page and l.status = 'published' and l.template <> ''
  on conflict (page_id, kind, key) do update set n = public.page_events.n + 1;
exception when check_violation or not_null_violation then return;
end $$;
create or replace function public.page_stats() returns jsonb language sql stable set search_path = public as $$
  with v as (select page_id, ad_source, sum(visits) as visits from public.page_visits group by 1, 2),
  o as (select page_id, ad_source, count(*) as orders, count(*) filter (where status = 'delivered') as delivered from public.orders where page_id is not null group by 1, 2)
  select coalesce(jsonb_agg(jsonb_build_object('pageId', coalesce(v.page_id, o.page_id), 'ad', coalesce(v.ad_source, o.ad_source),
    'visits', coalesce(v.visits, 0), 'orders', coalesce(o.orders, 0), 'delivered', coalesce(o.delivered, 0))), '[]')
  from v full join o on o.page_id = v.page_id and o.ad_source = v.ad_source;
$$;

revoke all on function public.review_link(uuid), public.review_products(public.orders), public.product_reviews(uuid), public.enter_page(text), public.page_shop(uuid), public.keep_order_page(), public.page_stats() from public, anon, authenticated;
revoke all on function public.public_landing(text), public.public_page_quote(text, jsonb), public.note_page_visit(text, text), public.note_page_event(text, text, text),
  public.public_review(uuid), public.leave_review(uuid, uuid, integer, text, text, text, boolean),
  public.place_page_order(text, jsonb, numeric, text, text, text, text, text, uuid, text, text, jsonb, text) from public;
grant execute on function public.public_landing(text), public.public_page_quote(text, jsonb), public.note_page_visit(text, text), public.note_page_event(text, text, text),
  public.public_review(uuid), public.leave_review(uuid, uuid, integer, text, text, text, boolean),
  public.place_page_order(text, jsonb, numeric, text, text, text, text, text, uuid, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.page_stats(), public.review_link(uuid) to authenticated;

revoke all on function public.shop_catalog(text), public.shop_sellable(text), public.shop_buyable(text), public.shop_quote(text, jsonb), public.extra_choices(text, jsonb, numeric, text),
  public.place_store_order_checked(text, jsonb, numeric, text, text, text, text, text, uuid, text, text), public.after_offer_of(text, uuid),
  public.count_offer_view(text, uuid, text), public.move_order_stock(uuid, integer), public.order_stock(), public.offer_stats(uuid) from public, anon, authenticated;
revoke all on function public.public_shop_cards(text, uuid[]), public.public_shop_quote(text, jsonb), public.public_after_offer(text, uuid),
  public.answer_after_offer(text, uuid, uuid, numeric), public.note_offer_view(text, uuid, text) from public;
grant execute on function public.public_shop_cards(text, uuid[]), public.public_shop_quote(text, jsonb), public.public_after_offer(text, uuid),
  public.answer_after_offer(text, uuid, uuid, numeric), public.note_offer_view(text, uuid, text) to anon, authenticated;
grant execute on function public.offer_stats(uuid) to authenticated;
