-- Product variants: sizes, colours and models with their own price, stock code and availability.
-- Additive and safe to run again. Products without variants, and every past order, stay exactly as they are.

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null,
  size text not null default '' check (char_length(size) <= 40),
  color text not null default '' check (char_length(color) <= 40),
  model text not null default '' check (char_length(model) <= 40),
  sku text check (char_length(sku) <= 60),
  -- Empty means the product's own price.
  price numeric(12,2) check (price > 0),
  available boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  check (btrim(size || color || model) <> ''),
  foreign key (product_id, owner_id) references public.products (id, owner_id) on delete cascade
);
create unique index if not exists product_variants_once on public.product_variants (product_id, lower(size), lower(color), lower(model));
create index if not exists product_variants_owner_idx on public.product_variants (owner_id);

alter table public.product_variants enable row level security;
drop policy if exists "product_variants_own" on public.product_variants;
create policy "product_variants_own" on public.product_variants for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.product_variants from anon;

-- Which one was ordered. The name on the order line already says it, and stays if the variant is deleted.
alter table public.order_items add column if not exists variant_id uuid references public.product_variants (id) on delete set null;
create index if not exists order_items_variant_idx on public.order_items (variant_id) where variant_id is not null;

create or replace function public.variant_label(p_color text, p_size text, p_model text) returns text language sql immutable as $$
  select concat_ws(' / ', nullif(btrim(p_color), ''), nullif(btrim(p_size), ''), nullif(btrim(p_model), ''));
$$;

-- As before (0012), and for a product with variants: the lowest price that can be bought, and sold out when none can.
create or replace function public.shop_catalog(p_slug text)
returns table (id uuid, slug text, name text, description text, category text, price numeric, compare_at_price numeric,
               benefits text[], features text[], media jsonb, featured boolean, sold_out boolean, place integer, added timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.slug, p.name, p.description, p.category, coalesce(v.lowest, p.price), p.compare_at_price, p.benefits, p.features,
         sp.media, sp.featured, sp.sold_out or coalesce(v.total > 0 and v.lowest is null, false), sp.position, sp.created_at
  from public.storefronts f
  join public.stores s on s.id = f.store_id and s.status = 'active'
  join public.store_products sp on sp.store_id = f.store_id and sp.visible and jsonb_array_length(sp.media) > 0
  join public.products p on p.id = sp.product_id and p.status = 'active' and p.currency = s.currency
  left join lateral (select count(*) as total, min(coalesce(x.price, p.price)) filter (where x.available) as lowest
                     from public.product_variants x where x.product_id = p.id) v on true
  where f.slug = p_slug and f.status = 'published';
$$;

-- What a cart line can be: a product without variants, or one variant. Each has one id, so the cart and the checkout
-- treat them alike.
create or replace function public.shop_buyable(p_slug text)
returns table (id uuid, product_id uuid, variant_id uuid, slug text, name text, category text, price numeric, compare_at_price numeric, media jsonb, sold_out boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.id, null::uuid, c.slug, c.name, c.category, c.price, c.compare_at_price, c.media, c.sold_out
  from public.shop_catalog(p_slug) c where not exists (select 1 from public.product_variants v where v.product_id = c.id)
  union all
  select v.id, c.id, v.id, c.slug, c.name || ' – ' || public.variant_label(v.color, v.size, v.model), c.category, coalesce(v.price, p.price),
         case when p.compare_at_price > coalesce(v.price, p.price) then p.compare_at_price end, c.media, c.sold_out or not v.available
  from public.shop_catalog(p_slug) c
  join public.products p on p.id = c.id
  join public.product_variants v on v.product_id = c.id;
$$;
revoke all on function public.shop_buyable(text) from public, anon, authenticated;

-- The same as 0012, with the choices a buyer has.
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
        'soldOut', sold_out, 'options', exists (select 1 from public.product_variants v where v.product_id = numbered.id), 'image', coalesce(media->0->>'s', '')) order by n)
      from numbered
      where n > (greatest(coalesce(p_page, 1), 1) - 1)::bigint * least(greatest(coalesce(p_size, 24), 1), 48)
        and n <= greatest(coalesce(p_page, 1), 1)::bigint * least(greatest(coalesce(p_size, 24), 1), 48)), '[]'::jsonb));
$$;

create or replace function public.public_shop_product(p_slug text, p_product text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', id, 'slug', slug, 'name', name, 'category', category, 'price', price, 'compareAtPrice', compare_at_price,
    'soldOut', sold_out, 'image', coalesce(media->0->>'s', ''),
    'variants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'color', v.color, 'size', v.size, 'model', v.model,
        'price', b.price, 'compareAtPrice', b.compare_at_price, 'soldOut', b.sold_out) order by v.position, v.created_at, v.id)
      from public.shop_buyable(p_slug) b join public.product_variants v on v.id = b.variant_id where b.product_id = c.id), '[]'::jsonb), 'description', description, 'benefits', benefits, 'features', features,
    'images', (select jsonb_agg(m.value->>'l' order by m.ordinality) from jsonb_array_elements(media) with ordinality m where m.value->>'l' <> ''))
  from public.shop_catalog(p_slug) c where slug = p_product limit 1;
$$;

create or replace function public.public_shop_cart(p_slug text, p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'slug', slug, 'name', name, 'category', category, 'price', price, 'compareAtPrice', compare_at_price,
    'soldOut', sold_out, 'image', coalesce(media->0->>'s', ''))), '[]'::jsonb)
  from public.shop_buyable(p_slug) where id = any (p_ids[1:20]);
$$;

-- The shop checkout of 0012, unchanged except that a line may be a variant.
create or replace function public.place_store_order(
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
  lines jsonb;
  n_lines integer;
  n_items integer;
  v_total numeric;
  missing jsonb;
begin
  select f.store_id, f.owner_id, s.currency into shop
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
    if found then return jsonb_build_object('reference', placed.reference, 'total', placed.total, 'currency', placed.currency); end if;

    if char_length(v_name) not between 2 and 120 then raise exception 'invalid_name'; end if;
    if coalesce(p_phone, '') !~ '^[0-9+() .-]{6,30}$' or char_length(digits) not between 6 and 15
       or digits ~ '^(.)\1*$' then raise exception 'invalid_phone'; end if;
    if char_length(v_city) not between 2 and 80 then raise exception 'invalid_city'; end if;
    if char_length(v_address) not between 3 and 300 then raise exception 'invalid_address'; end if;
    if char_length(v_note) > 500 then raise exception 'invalid_note'; end if;

    if p_request is null or jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'invalid_cart'; end if;
    if jsonb_array_length(p_lines) not between 1 and 20 then raise exception 'invalid_cart'; end if;
    if exists (select 1 from jsonb_array_elements(p_lines) l
               where coalesce(l->>'id', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
                  or coalesce(l->>'quantity', '') !~ '^([1-9]|10)$')
       or (select count(distinct l->>'id') <> count(*) from jsonb_array_elements(p_lines) l)
    then raise exception 'invalid_cart'; end if;

    select jsonb_agg(l->>'id') filter (where c.id is null or c.sold_out),
           jsonb_agg(jsonb_build_object('product', c.product_id, 'variant', c.variant_id, 'name', c.name, 'price', c.price, 'quantity', (l->>'quantity')::integer) order by n),
           count(*), sum((l->>'quantity')::integer), sum(c.price * (l->>'quantity')::integer)
      into missing, lines, n_lines, n_items, v_total
    from jsonb_array_elements(p_lines) with ordinality as x (l, n)
    left join public.shop_buyable(p_slug) c on c.id = (l->>'id')::uuid;
    -- Not a failed attempt by the buyer, so these two are answered and never counted against them.
    if missing is not null then return jsonb_build_object('error', 'unavailable', 'ids', missing); end if;
    if p_total is distinct from v_total then return jsonb_build_object('error', 'price_changed', 'total', v_total); end if;

    -- The same cart filled in again a few minutes later: one order.
    select o.* into placed from public.orders o
    where o.store_id = shop.store_id and o.channel = 'store' and o.status = 'pending'
      and o.created_at > now() - interval '10 minutes' and o.items = n_items and o.total = v_total
      and lower(o.address) = lower(v_address) and regexp_replace(o.customer_contact, '[^0-9]', '', 'g') = digits
      and (select count(*) from public.order_items i where i.order_id = o.id) = n_lines
      and not exists (select 1 from jsonb_array_elements(p_lines) l where not exists (
        select 1 from public.order_items i where i.order_id = o.id and coalesce(i.variant_id, i.product_id) = (l->>'id')::uuid and i.quantity = (l->>'quantity')::integer))
    order by o.created_at desc limit 1;
    if found then return jsonb_build_object('reference', placed.reference, 'total', placed.total, 'currency', placed.currency); end if;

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
                               city, address, note, items, total, currency, source, flags, ip_hash)
    values (p_request, shop.owner_id, shop.store_id, 'store',
            (lines->0->>'name') || case when n_lines > 1 then ' + ' || (n_lines - 1) || ' more' else '' end,
            'SH-' || upper(substr(md5(p_request::text), 1, 8)), v_name, btrim(p_phone), v_city, v_address, v_note,
            n_items, v_total, shop.currency, 'checkout', v_flags, v_hash)
    returning * into placed;
    insert into public.order_items (order_id, owner_id, product_id, variant_id, name, unit_price, quantity, position)
    select placed.id, shop.owner_id, (l->>'product')::uuid, (l->>'variant')::uuid, l->>'name', (l->>'price')::numeric, (l->>'quantity')::integer, n
    from jsonb_array_elements(lines) with ordinality as x (l, n);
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
  return jsonb_build_object('reference', placed.reference, 'total', placed.total, 'currency', placed.currency);
end $$;
