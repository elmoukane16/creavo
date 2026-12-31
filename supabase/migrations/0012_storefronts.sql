-- Full online shops: public storefront settings, the products each shop sells, and orders with several products.
-- Additive and safe to run again. Landing pages and their checkout are not changed.

create unique index if not exists orders_id_owner_key on public.orders (id, owner_id);

-- One public shop at most per store. A store is never public by itself. -------------------------
create table if not exists public.storefronts (
  store_id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  language text not null default 'fr' check (language in ('fr', 'en')),
  tagline text not null default '' check (char_length(tagline) <= 160),
  about text not null default '' check (char_length(about) <= 2000),
  accent text not null default '#b8470f' check (accent ~ '^#[0-9a-f]{6}$'),
  layout text not null default 'classic' check (layout in ('classic', 'bold')),
  sections text[] not null default '{cover,featured,categories,newest,steps,about}'
    check (sections <@ array['cover', 'featured', 'categories', 'newest', 'steps', 'about']),
  -- Files in the public store-media folder.
  logo_path text not null default '' check (logo_path = '' or logo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200}$'),
  cover_path text not null default '' check (cover_path = '' or cover_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9/_.-]{1,200}$'),
  phone text not null default '' check (phone = '' or phone ~ '^[0-9+() .-]{6,30}$'),
  whatsapp text not null default '' check (whatsapp = '' or whatsapp ~ '^([+]|00)[0-9() .-]{6,28}$'),
  delivery_note text not null default '' check (char_length(delivery_note) <= 1000),
  returns_note text not null default '' check (char_length(returns_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, owner_id),
  foreign key (store_id, owner_id) references public.stores (id, owner_id) on delete cascade
);

-- Which products a shop sells. Names, prices and texts stay on the product. ---------------------
create table if not exists public.store_products (
  store_id uuid not null,
  product_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  visible boolean not null default true,
  featured boolean not null default false,
  sold_out boolean not null default false,
  position integer not null default 0,
  -- Public photo copies, [{"id","s","l"}]. Present only while the shop is published and the product is shown.
  media jsonb not null default '[]' check (jsonb_typeof(media) = 'array'),
  created_at timestamptz not null default now(),
  primary key (store_id, product_id),
  foreign key (store_id, owner_id) references public.storefronts (store_id, owner_id) on delete cascade,
  foreign key (product_id, owner_id) references public.products (id, owner_id) on delete cascade
);
create index if not exists store_products_product_idx on public.store_products (product_id);
create index if not exists store_products_owner_idx on public.store_products (owner_id);

-- What each shop order contained. Name and price are copied, so past orders never change. --------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null,
  product_id uuid,
  name text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 10),
  position integer not null default 0,
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete cascade,
  foreign key (product_id, owner_id) references public.products (id, owner_id) on delete set null (product_id)
);
create index if not exists order_items_order_idx on public.order_items (order_id, position);
create index if not exists order_items_product_idx on public.order_items (product_id);

alter table public.orders add column if not exists channel text not null default '' check (channel in ('', 'store'));
create index if not exists orders_shop_idx on public.orders (store_id, created_at) where channel = 'store';

-- Access: each merchant sees and changes only their own records. ---------------------------------
alter table public.storefronts enable row level security;
alter table public.store_products enable row level security;
alter table public.order_items enable row level security;
drop policy if exists storefronts_own on public.storefronts;
create policy storefronts_own on public.storefronts for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists store_products_own on public.store_products;
create policy store_products_own on public.store_products for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists order_items_read on public.order_items;
create policy order_items_read on public.order_items for select to authenticated using (owner_id = auth.uid());
revoke all on public.storefronts, public.store_products, public.order_items from anon, authenticated;
grant select, insert, update, delete on public.storefronts, public.store_products to authenticated;
grant select on public.order_items to authenticated;
grant all on public.storefronts, public.store_products, public.order_items to service_role;

drop trigger if exists storefronts_touch on public.storefronts;
create trigger storefronts_touch before update on public.storefronts for each row execute function public.touch_updated_at();

-- A shop goes public only with what buyers need to trust and reach the seller.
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
      where sp.store_id = new.store_id and sp.visible and p.status = 'active' and p.currency = s.currency)
    then raise exception 'product_required'; end if;
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end $$;
drop trigger if exists storefronts_check on public.storefronts;
create trigger storefronts_check before insert or update on public.storefronts
for each row execute function public.check_storefront();

-- The lines of a shop order are fixed, so its product text and quantity are too. The total may change after a call.
create or replace function public.keep_shop_order_lines() returns trigger language plpgsql as $$
begin
  if old.channel = 'store' then
    new.channel := old.channel;
    new.product_name := old.product_name;
    new.items := old.items;
  end if;
  return new;
end $$;
drop trigger if exists orders_keep_lines on public.orders;
create trigger orders_keep_lines before update on public.orders
for each row execute function public.keep_shop_order_lines();

-- Public photo copies. Originals stay in the private product-images folder. ----------------------
insert into storage.buckets (id, name, public) values ('store-media', 'store-media', true) on conflict (id) do nothing;
update storage.buckets set file_size_limit = 1048576, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
where id = 'store-media';
drop policy if exists "store_media_select_own" on storage.objects;
create policy "store_media_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'store-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "store_media_insert_own" on storage.objects;
create policy "store_media_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'store-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "store_media_update_own" on storage.objects;
create policy "store_media_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'store-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "store_media_delete_own" on storage.objects;
create policy "store_media_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'store-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- What a visitor may read. Nothing identifies the owner. ------------------------------------------

-- The one definition of "on sale here", used by every page, the cart and the checkout.
create or replace function public.shop_catalog(p_slug text)
returns table (id uuid, slug text, name text, description text, category text, price numeric, compare_at_price numeric,
               benefits text[], features text[], media jsonb, featured boolean, sold_out boolean, place integer, added timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.slug, p.name, p.description, p.category, p.price, p.compare_at_price, p.benefits, p.features,
         sp.media, sp.featured, sp.sold_out, sp.position, sp.created_at
  from public.storefronts f
  join public.stores s on s.id = f.store_id and s.status = 'active'
  join public.store_products sp on sp.store_id = f.store_id and sp.visible and jsonb_array_length(sp.media) > 0
  join public.products p on p.id = sp.product_id and p.status = 'active' and p.currency = s.currency
  where f.slug = p_slug and f.status = 'published';
$$;

-- Published shop settings, with the categories that have something on sale.
create or replace function public.public_shop(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'slug', f.slug, 'name', s.name, 'currency', s.currency, 'language', f.language, 'tagline', f.tagline, 'about', f.about,
    'accent', f.accent, 'layout', f.layout, 'sections', f.sections, 'logoPath', f.logo_path, 'coverPath', f.cover_path,
    'phone', f.phone, 'whatsapp', f.whatsapp, 'deliveryNote', f.delivery_note, 'returnsNote', f.returns_note,
    'categories', coalesce((select jsonb_agg(c.category order by c.n desc, c.category)
                            from (select category, count(*) n from public.shop_catalog(p_slug) group by category) c), '[]'::jsonb))
  from public.storefronts f join public.stores s on s.id = f.store_id and s.status = 'active'
  where f.slug = p_slug and f.status = 'published';
$$;

create or replace function public.shop_search_key(p_text text) returns text language sql immutable as $$
  select translate(lower(coalesce(p_text, '')), 'àâäáãçéèêëíìîïñóòôöõúùûüýÿ’', 'aaaaaceeeeiiiinooooouuuuyy''');
$$;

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
        'soldOut', sold_out, 'image', coalesce(media->0->>'s', '')) order by n)
      from numbered
      where n > (greatest(coalesce(p_page, 1), 1) - 1)::bigint * least(greatest(coalesce(p_size, 24), 1), 48)
        and n <= greatest(coalesce(p_page, 1), 1)::bigint * least(greatest(coalesce(p_size, 24), 1), 48)), '[]'::jsonb));
$$;

create or replace function public.public_shop_product(p_slug text, p_product text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', id, 'slug', slug, 'name', name, 'category', category, 'price', price, 'compareAtPrice', compare_at_price,
    'soldOut', sold_out, 'image', coalesce(media->0->>'s', ''), 'description', description, 'benefits', benefits, 'features', features,
    'images', (select jsonb_agg(m.value->>'l' order by m.ordinality) from jsonb_array_elements(media) with ordinality m where m.value->>'l' <> ''))
  from public.shop_catalog(p_slug) where slug = p_product limit 1;
$$;

-- Current names and prices for a cart. Products no longer on sale are simply missing from the answer.
create or replace function public.public_shop_cart(p_slug text, p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'slug', slug, 'name', name, 'category', category, 'price', price, 'compareAtPrice', compare_at_price,
    'soldOut', sold_out, 'image', coalesce(media->0->>'s', ''))), '[]'::jsonb)
  from public.shop_catalog(p_slug) where id = any (p_ids[1:20]);
$$;

create or replace function public.shop_checkout_token(p_slug text) returns text
language sql stable security definer set search_path = public as $$
  select t.issued || '.' || public.checkout_signature('store:' || p_slug, t.issued)
  from (select floor(extract(epoch from now()))::bigint as issued) t;
$$;

-- The shop checkout. Same protections as place_cod_order (0008-0011), which stays untouched; tests run both.
-- p_lines is [{"id": product, "quantity": n}] and p_total is what the buyer saw. Prices always come from the products.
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
           jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'price', c.price, 'quantity', (l->>'quantity')::integer) order by n),
           count(*), sum((l->>'quantity')::integer), sum(c.price * (l->>'quantity')::integer)
      into missing, lines, n_lines, n_items, v_total
    from jsonb_array_elements(p_lines) with ordinality as x (l, n)
    left join public.shop_catalog(p_slug) c on c.id = (l->>'id')::uuid;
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
        select 1 from public.order_items i where i.order_id = o.id and i.product_id = (l->>'id')::uuid and i.quantity = (l->>'quantity')::integer))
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
    insert into public.order_items (order_id, owner_id, product_id, name, unit_price, quantity, position)
    select placed.id, shop.owner_id, (l->>'id')::uuid, l->>'name', (l->>'price')::numeric, (l->>'quantity')::integer, n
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

revoke all on function public.shop_catalog(text) from public, anon, authenticated;
revoke all on function public.public_shop(text), public.public_shop_products(text, text, text, text, integer, boolean, integer),
  public.public_shop_product(text, text), public.public_shop_cart(text, uuid[]), public.shop_checkout_token(text),
  public.place_store_order(text, jsonb, numeric, text, text, text, text, text, uuid, text, text) from public;
grant execute on function public.public_shop(text), public.public_shop_products(text, text, text, text, integer, boolean, integer),
  public.public_shop_product(text, text), public.public_shop_cart(text, uuid[]), public.shop_checkout_token(text),
  public.place_store_order(text, jsonb, numeric, text, text, text, text, text, uuid, text, text) to anon, authenticated;
