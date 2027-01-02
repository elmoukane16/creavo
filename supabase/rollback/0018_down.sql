-- Undoes 0018_themes_offers.sql. Made and tested by scripts/rehearse-launch.mjs; do not edit by hand.
-- What was typed in the new columns and tables is lost. Older data and orders stay. Save the database first, and put the older site back online before.
begin;
drop trigger if exists "stores_currency" on stores;
drop trigger if exists "orders_stock" on orders;
drop trigger if exists "orders_stock_delete" on orders;
drop trigger if exists "landing_pages_check" on landing_pages;
drop trigger if exists "orders_page" on orders;
drop policy if exists "store_videos_select_own" on storage.objects;
drop policy if exists "store_videos_insert_own" on storage.objects;
drop policy if exists "store_videos_delete_own" on storage.objects;
alter table landing_pages drop constraint if exists "landing_pages_blocks_check";
alter table landing_pages drop constraint if exists "landing_pages_blocks_not_null";
alter table landing_pages drop constraint if exists "landing_pages_credits_check";
alter table landing_pages drop constraint if exists "landing_pages_credits_not_null";
alter table landing_pages drop constraint if exists "landing_pages_cutouts_check";
alter table landing_pages drop constraint if exists "landing_pages_cutouts_not_null";
alter table landing_pages drop constraint if exists "landing_pages_palette_check";
alter table landing_pages drop constraint if exists "landing_pages_palette_not_null";
alter table landing_pages drop constraint if exists "landing_pages_proposal_check";
alter table landing_pages drop constraint if exists "landing_pages_share_photo_check";
alter table landing_pages drop constraint if exists "landing_pages_share_photo_not_null";
alter table landing_pages drop constraint if exists "landing_pages_share_title_check";
alter table landing_pages drop constraint if exists "landing_pages_share_title_not_null";
alter table landing_pages drop constraint if exists "landing_pages_style_check";
alter table landing_pages drop constraint if exists "landing_pages_style_not_null";
alter table landing_pages drop constraint if exists "landing_pages_template_check";
alter table landing_pages drop constraint if exists "landing_pages_template_not_null";
alter table landing_pages drop constraint if exists "landing_pages_voice_check";
alter table landing_pages drop constraint if exists "landing_pages_voice_not_null";
alter table order_items drop constraint if exists "order_items_line_total_check";
alter table order_items drop constraint if exists "order_items_offer_check";
alter table order_items drop constraint if exists "order_items_offer_not_null";
alter table order_items drop constraint if exists "order_items_stock_held_not_null";
alter table orders drop constraint if exists "orders_after_offer_check";
alter table orders drop constraint if exists "orders_after_offer_not_null";
alter table orders drop constraint if exists "orders_delivery_fee_check";
alter table orders drop constraint if exists "orders_delivery_fee_not_null";
alter table orders drop constraint if exists "orders_order_button_check";
alter table orders drop constraint if exists "orders_order_button_not_null";
alter table orders drop constraint if exists "orders_review_key_key";
alter table product_variants drop constraint if exists "product_variants_image_id_check";
alter table product_variants drop constraint if exists "product_variants_image_id_not_null";
alter table product_variants drop constraint if exists "product_variants_stock_check";
alter table products drop constraint if exists "products_option_labels_check";
alter table products drop constraint if exists "products_option_labels_not_null";
alter table products drop constraint if exists "products_stock_check";
alter table store_products drop constraint if exists "store_products_other_pricing_check";
alter table store_products drop constraint if exists "store_products_other_pricing_not_null";
alter table store_products drop constraint if exists "store_products_price_check";
alter table store_products drop constraint if exists "store_products_price_currency_check";
alter table store_products drop constraint if exists "store_products_price_currency_not_null";
alter table store_products drop constraint if exists "store_products_pricing_check";
alter table store_products drop constraint if exists "store_products_pricing_not_null";
alter table storefronts drop constraint if exists "storefronts_delivery_fee_check";
alter table storefronts drop constraint if exists "storefronts_guarantee_check";
alter table storefronts drop constraint if exists "storefronts_guarantee_not_null";
alter table storefronts drop constraint if exists "storefronts_other_fees_check";
alter table storefronts drop constraint if exists "storefronts_other_fees_not_null";
alter table storefronts drop constraint if exists "storefronts_slides_check";
alter table storefronts drop constraint if exists "storefronts_slides_not_null";
alter table storefronts drop constraint if exists "storefronts_theme_check";
alter table storefronts drop constraint if exists "storefronts_theme_not_null";
alter table stores drop constraint if exists "stores_country_check";
alter table stores drop constraint if exists "stores_country_not_null";
drop table if exists public."offer_views" cascade;
drop table if exists public."page_events" cascade;
drop table if exists public."page_visits" cascade;
drop table if exists public."photo_searches" cascade;
drop table if exists public."reviews" cascade;
drop index if exists public."reviews_product_idx";
alter table public.products drop column if exists "stock";
alter table public.products drop column if exists "option_labels";
alter table public.stores drop column if exists "country";
alter table public.product_variants drop column if exists "stock";
alter table public.product_variants drop column if exists "image_id";
alter table public.store_products drop column if exists "price";
alter table public.store_products drop column if exists "price_currency";
alter table public.store_products drop column if exists "pricing";
alter table public.store_products drop column if exists "other_pricing";
alter table public.storefronts drop column if exists "theme";
alter table public.storefronts drop column if exists "delivery_fee";
alter table public.storefronts drop column if exists "slides";
alter table public.storefronts drop column if exists "guarantee";
alter table public.storefronts drop column if exists "other_fees";
alter table public.order_items drop column if exists "line_total";
alter table public.order_items drop column if exists "normal_price";
alter table public.order_items drop column if exists "offer";
alter table public.order_items drop column if exists "offer_host";
alter table public.order_items drop column if exists "stock_held";
alter table public.landing_pages drop column if exists "template";
alter table public.landing_pages drop column if exists "style";
alter table public.landing_pages drop column if exists "blocks";
alter table public.landing_pages drop column if exists "voice";
alter table public.landing_pages drop column if exists "palette";
alter table public.landing_pages drop column if exists "cutouts";
alter table public.landing_pages drop column if exists "share_title";
alter table public.landing_pages drop column if exists "share_photo";
alter table public.landing_pages drop column if exists "proposal";
alter table public.landing_pages drop column if exists "credits";
alter table public.orders drop column if exists "delivery_fee";
alter table public.orders drop column if exists "after_offer";
alter table public.orders drop column if exists "review_key";
alter table public.orders drop column if exists "order_button";
drop function if exists public.note_offer_view(text,uuid,text) cascade;
drop function if exists public.shop_changes_currency() cascade;
drop function if exists public.money_unit(text) cascade;
drop function if exists public.percent_price(numeric,integer,numeric,text) cascade;
drop function if exists public.offer_price(jsonb,numeric,numeric,numeric,text) cascade;
drop function if exists public.variant_price(jsonb,uuid,numeric,numeric,text) cascade;
drop function if exists public.offers_on(text) cascade;
drop function if exists public.store_price(store_products,products,text) cascade;
drop function if exists public.quantity_offers(jsonb,numeric,numeric,text) cascade;
drop function if exists public.valid_cart(jsonb) cascade;
drop function if exists public.order_line_names(jsonb) cascade;
drop function if exists public.shop_quote(text,jsonb) cascade;
drop function if exists public.valid_picture(text) cascade;
drop function if exists public.valid_blocks(jsonb) cascade;
drop function if exists public.valid_tokens(jsonb) cascade;
drop function if exists public.valid_palette(jsonb) cascade;
drop function if exists public.keep_photo_search(text,integer,jsonb) cascade;
drop function if exists public.check_landing() cascade;
drop function if exists public.valid_slides(jsonb) cascade;
drop function if exists public.valid_guarantee(jsonb) cascade;
drop function if exists public.valid_labels(jsonb) cascade;
drop function if exists public.valid_rule(jsonb,boolean,boolean) cascade;
drop function if exists public.valid_pricing(jsonb) cascade;
drop function if exists public.keep_order_page() cascade;
drop function if exists public.review_products(orders) cascade;
drop function if exists public.product_reviews(uuid) cascade;
drop function if exists public.enter_page(text) cascade;
drop function if exists public.page_shop(uuid) cascade;
drop function if exists public.public_landing(text) cascade;
drop function if exists public.public_page_quote(text,jsonb) cascade;
drop function if exists public.note_page_visit(text,text) cascade;
drop function if exists public.note_page_event(text,text,text) cascade;
drop function if exists public.public_review(uuid) cascade;
drop function if exists public.leave_review(uuid,uuid,integer,text,text,text,boolean) cascade;
drop function if exists public.place_page_order(text,jsonb,numeric,text,text,text,text,text,uuid,text,text,jsonb,text) cascade;
drop function if exists public.page_stats() cascade;
drop function if exists public.review_link(uuid) cascade;
drop function if exists public.shop_sellable(text) cascade;
drop function if exists public.extra_choices(text,jsonb,numeric,text) cascade;
drop function if exists public.after_offer_of(text,uuid) cascade;
drop function if exists public.count_offer_view(text,uuid,text) cascade;
drop function if exists public.move_order_stock(uuid,integer) cascade;
drop function if exists public.order_stock() cascade;
drop function if exists public.public_shop_cards(text,uuid[]) cascade;
drop function if exists public.public_shop_quote(text,jsonb) cascade;
drop function if exists public.public_after_offer(text,uuid) cascade;
drop function if exists public.answer_after_offer(text,uuid,uuid,numeric) cascade;
drop function if exists public.offer_stats(uuid) cascade;
CREATE OR REPLACE FUNCTION public.keep_shop_order_lines()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if old.channel = 'store' then
    new.channel := old.channel;
    new.product_name := old.product_name;
    new.items := old.items;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.check_storefront()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
end $function$
;
CREATE OR REPLACE FUNCTION public.shop_catalog(p_slug text)
 RETURNS TABLE(id uuid, slug text, name text, description text, category text, price numeric, compare_at_price numeric, benefits text[], features text[], media jsonb, featured boolean, sold_out boolean, place integer, added timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p.id, p.slug, p.name, p.description, p.category, coalesce(v.lowest, p.price), p.compare_at_price, p.benefits, p.features,
         sp.media, sp.featured, sp.sold_out or coalesce(v.total > 0 and v.lowest is null, false), sp.position, sp.created_at
  from public.storefronts f
  join public.stores s on s.id = f.store_id and s.status = 'active'
  join public.store_products sp on sp.store_id = f.store_id and sp.visible and jsonb_array_length(sp.media) > 0
  join public.products p on p.id = sp.product_id and p.status = 'active' and p.currency = s.currency
  left join lateral (select count(*) as total, min(coalesce(x.price, p.price)) filter (where x.available) as lowest
                     from public.product_variants x where x.product_id = p.id) v on true
  where f.slug = p_slug and f.status = 'published';
$function$
;
CREATE OR REPLACE FUNCTION public.public_shop(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'slug', f.slug, 'name', s.name, 'currency', s.currency, 'language', f.language, 'tagline', f.tagline, 'about', f.about,
    'accent', f.accent, 'layout', f.layout, 'sections', f.sections, 'logoPath', f.logo_path, 'coverPath', f.cover_path,
    'phone', f.phone, 'whatsapp', f.whatsapp, 'deliveryNote', f.delivery_note, 'returnsNote', f.returns_note,
    'categories', coalesce((select jsonb_agg(c.category order by c.n desc, c.category)
                            from (select category, count(*) n from public.shop_catalog(p_slug) group by category) c), '[]'::jsonb))
  from public.storefronts f join public.stores s on s.id = f.store_id and s.status = 'active'
  where f.slug = p_slug and f.status = 'published';
$function$
;
CREATE OR REPLACE FUNCTION public.public_shop_product(p_slug text, p_product text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'id', id, 'slug', slug, 'name', name, 'category', category, 'price', price, 'compareAtPrice', compare_at_price,
    'soldOut', sold_out, 'image', coalesce(media->0->>'s', ''),
    'variants', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'color', v.color, 'size', v.size, 'model', v.model,
        'price', b.price, 'compareAtPrice', b.compare_at_price, 'soldOut', b.sold_out) order by v.position, v.created_at, v.id)
      from public.shop_buyable(p_slug) b join public.product_variants v on v.id = b.variant_id where b.product_id = c.id), '[]'::jsonb), 'description', description, 'benefits', benefits, 'features', features,
    'images', (select jsonb_agg(m.value->>'l' order by m.ordinality) from jsonb_array_elements(media) with ordinality m where m.value->>'l' <> ''))
  from public.shop_catalog(p_slug) c where slug = p_product limit 1;
$function$
;
CREATE OR REPLACE FUNCTION public.public_shop_products(p_slug text, p_category text DEFAULT ''::text, p_search text DEFAULT ''::text, p_sort text DEFAULT 'featured'::text, p_page integer DEFAULT 1, p_featured boolean DEFAULT false, p_size integer DEFAULT 24)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.place_cod_order(p_slug text, p_name text, p_phone text, p_city text, p_address text, p_quantity integer, p_note text, p_request uuid, p_token text, p_trap text, p_source jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.note_order_source(p_source);
  return public.place_cod_order_checked(p_slug, p_name, p_phone, p_city, p_address, p_quantity, p_note, p_request, p_token, p_trap);
end $function$
;
CREATE OR REPLACE FUNCTION public.shop_buyable(p_slug text)
 RETURNS TABLE(id uuid, product_id uuid, variant_id uuid, slug text, name text, category text, price numeric, compare_at_price numeric, media jsonb, sold_out boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select c.id, c.id, null::uuid, c.slug, c.name, c.category, c.price, c.compare_at_price, c.media, c.sold_out
  from public.shop_catalog(p_slug) c where not exists (select 1 from public.product_variants v where v.product_id = c.id)
  union all
  select v.id, c.id, v.id, c.slug, c.name || ' – ' || public.variant_label(v.color, v.size, v.model), c.category, coalesce(v.price, p.price),
         case when p.compare_at_price > coalesce(v.price, p.price) then p.compare_at_price end, c.media, c.sold_out or not v.available
  from public.shop_catalog(p_slug) c
  join public.products p on p.id = c.id
  join public.product_variants v on v.product_id = c.id;
$function$
;
CREATE OR REPLACE FUNCTION public.place_store_order_checked(p_slug text, p_lines jsonb, p_total numeric, p_name text, p_phone text, p_city text, p_address text, p_note text, p_request uuid, p_token text, p_trap text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$
;
revoke all on function public.keep_shop_order_lines() from public, anon, authenticated, service_role;
grant execute on function public.keep_shop_order_lines() to public;
revoke all on function public.check_storefront() from public, anon, authenticated, service_role;
grant execute on function public.check_storefront() to public;
revoke all on function public.shop_catalog(text) from public, anon, authenticated, service_role;
revoke all on function public.public_shop(text) from public, anon, authenticated, service_role;
grant execute on function public.public_shop(text) to anon, authenticated;
revoke all on function public.place_cod_order(text,text,text,text,text,integer,text,uuid,text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.place_cod_order(text,text,text,text,text,integer,text,uuid,text,text,jsonb) to anon, authenticated;
revoke all on function public.shop_buyable(text) from public, anon, authenticated, service_role;
revoke all on function public.public_shop_products(text,text,text,text,integer,boolean,integer) from public, anon, authenticated, service_role;
grant execute on function public.public_shop_products(text,text,text,text,integer,boolean,integer) to anon, authenticated;
revoke all on function public.public_shop_product(text,text) from public, anon, authenticated, service_role;
grant execute on function public.public_shop_product(text,text) to anon, authenticated;
revoke all on function public.place_store_order_checked(text,jsonb,numeric,text,text,text,text,text,uuid,text,text) from public, anon, authenticated, service_role;
do $undo$ begin
  if exists (select 1 from pg_default_acl where defaclnamespace = 'public'::regnamespace and defaclobjtype = 'f' and defaclacl::text like '%service_role=X%') then
    grant execute on function public.keep_shop_order_lines() to anon, authenticated, service_role;
    grant execute on function public.check_storefront() to anon, authenticated, service_role;
    grant execute on function public.shop_catalog(text) to service_role;
    grant execute on function public.public_shop(text) to service_role;
    grant execute on function public.place_cod_order(text,text,text,text,text,integer,text,uuid,text,text,jsonb) to service_role;
    grant execute on function public.shop_buyable(text) to service_role;
    grant execute on function public.public_shop_products(text,text,text,text,integer,boolean,integer) to service_role;
    grant execute on function public.public_shop_product(text,text) to service_role;
    grant execute on function public.place_store_order_checked(text,jsonb,numeric,text,text,text,text,text,uuid,text,text) to service_role;
  end if;
end $undo$;
-- The "store-videos" folder stays. To remove it: Supabase > Storage, by hand.
commit;
