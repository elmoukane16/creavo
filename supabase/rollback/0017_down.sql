-- Undoes 0017_google_sheets.sql. Made and tested by scripts/rehearse-launch.mjs; do not edit by hand.
-- What was typed in the new columns and tables is lost. Older data and orders stay. Save the database first, and put the older site back online before.
begin;
drop trigger if exists "orders_source" on orders;
drop trigger if exists "orders_sheet" on orders;
drop trigger if exists "orders_sheet_change" on orders;
alter table orders drop constraint if exists "orders_ad_source_not_null";
alter table orders drop constraint if exists "orders_ad_source_check";
alter table orders drop constraint if exists "orders_utm_source_not_null";
alter table orders drop constraint if exists "orders_utm_source_check";
alter table orders drop constraint if exists "orders_utm_campaign_not_null";
alter table orders drop constraint if exists "orders_utm_campaign_check";
alter table orders drop constraint if exists "orders_utm_content_not_null";
alter table orders drop constraint if exists "orders_utm_content_check";
drop table if exists public."sheet_claims" cascade;
drop table if exists public."sheet_connections" cascade;
drop table if exists public."sheet_jobs" cascade;
drop table if exists public."sheet_jobs_id_seq" cascade;
drop table if exists public."sheet_layouts" cascade;
drop table if exists public."sheet_proofs" cascade;
drop table if exists public."sheet_rows" cascade;
drop index if exists public."sheet_jobs_due_idx";
alter table public.orders drop column if exists "ad_source";
alter table public.orders drop column if exists "utm_source";
alter table public.orders drop column if exists "utm_campaign";
alter table public.orders drop column if exists "utm_content";
drop function if exists public.place_cod_order_checked(text,text,text,text,text,integer,text,uuid,text,text) cascade;
drop function if exists public.note_order_source(jsonb) cascade;
drop function if exists public.keep_order_source() cascade;
drop function if exists public.place_cod_order(text,text,text,text,text,integer,text,uuid,text,text,jsonb) cascade;
drop function if exists public.place_store_order(text,jsonb,numeric,text,text,text,text,text,uuid,text,text,jsonb) cascade;
drop function if exists public.place_store_order_checked(text,jsonb,numeric,text,text,text,text,text,uuid,text,text) cascade;
drop function if exists public.free_sheet_claim() cascade;
drop function if exists public.queue_sheet_job(uuid,uuid,uuid,text) cascade;
drop function if exists public.queue_order_for_sheet() cascade;
drop function if exists public.kick_sheet_sync() cascade;
drop function if exists public.retry_sheet_jobs() cascade;
drop function if exists public.sheet_known_layouts(uuid,text) cascade;
drop function if exists public.keep_sheet_layout(uuid,text,bigint,jsonb,text) cascade;
drop function if exists public.sheet_hold(uuid,uuid) cascade;
drop function if exists public.sheet_release(uuid,uuid) cascade;
drop function if exists public.take_sheet_jobs(uuid,integer) cascade;
drop function if exists public.sheet_columns(uuid,uuid,bigint,text,jsonb,text) cascade;
drop function if exists public.sheet_start(uuid,text) cascade;
drop function if exists public.sheet_proof(uuid,text) cascade;
drop function if exists public.sheet_claim(uuid,text) cascade;
drop function if exists public.sheet_connect(uuid,uuid,uuid,text,text,bigint,text,text,jsonb,boolean) cascade;
drop function if exists public.sheet_change(uuid,uuid,text) cascade;
drop function if exists public.finish_sheet_jobs(uuid,uuid,jsonb,text,text,jsonb) cascade;
drop function if exists public.sheet_tested(uuid,uuid,text,text,text) cascade;
CREATE OR REPLACE FUNCTION public.place_cod_order(p_slug text, p_name text, p_phone text, p_city text, p_address text, p_quantity integer, p_note text, p_request uuid, p_token text, p_trap text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_ip text := coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', '');
  v_hash text := '';
  v_bucket text;
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_owner uuid;
  result jsonb;
begin
  -- One checkout at a time per merchant, on every server: the counts below are then exact.
  select owner_id into v_owner from public.landing_pages where slug = p_slug and status = 'published';
  if v_owner is not null then perform pg_advisory_xact_lock(hashtext('checkout:' || v_owner::text)); end if;

  if v_ip <> '' then
    select encode(sha256(convert_to(secret || v_ip, 'UTF8')), 'hex') into v_hash from public.checkout_secret;
    v_bucket := v_hash || ':' || left(coalesce(p_slug, ''), 80);
    -- Generous: many buyers share one mobile network address.
    if (select coalesce(sum(n), 0) from public.checkout_failures
        where bucket = v_bucket and minute > now() - interval '1 hour') >= 30
    then return jsonb_build_object('error', 'too_many_attempts'); end if;
  end if;

  begin
    -- Counted per merchant, so one shop being abused never blocks another shop's buyers.
    if v_hash <> '' and not exists (select 1 from public.orders where id = p_request)
       and (select count(*) from public.orders
            where owner_id = v_owner and ip_hash = v_hash and created_at > now() - interval '1 day') >= 150
    then raise exception 'too_many_orders'; end if;
    result := public.place_cod_order_core(p_slug, p_name, p_phone, p_city, p_address, p_quantity, p_note,
                                          p_request, p_token, p_trap);
  exception when raise_exception then
    -- The inner changes are undone by now; only the count below is kept.
    if v_hash <> '' and sqlerrm not in ('too_fast', 'page_unavailable') then
      insert into public.checkout_failures (bucket) values (v_bucket)
      on conflict (bucket, minute) do update set n = public.checkout_failures.n + 1;
      delete from public.checkout_failures where minute < now() - interval '2 days';
    end if;
    return jsonb_build_object('error', sqlerrm);
  end;

  -- The scrambled network address is only needed for the limits above, so it is not kept.
  update public.orders set ip_hash = ''
  where owner_id = v_owner and ip_hash <> '' and created_at < now() - interval '2 days';

  -- A number counting up or down is accepted and marked: some real numbers look odd.
  if char_length(digits) >= 8 and (position(right(digits, 7) in '01234567890123456') > 0
       or position(right(digits, 7) in '98765432109876543') > 0) then
    update public.orders set flags = flags || 'odd_phone'::text
    where id = p_request and not ('odd_phone' = any (flags));
  end if;
  return result;
end $function$
;
CREATE OR REPLACE FUNCTION public.place_store_order(p_slug text, p_lines jsonb, p_total numeric, p_name text, p_phone text, p_city text, p_address text, p_note text, p_request uuid, p_token text, p_trap text)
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
CREATE OR REPLACE FUNCTION public.public_page(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'slug', l.slug, 'title', l.title, 'headline', l.headline, 'description', l.description,
    'price', l.price, 'compareAtPrice', l.compare_at_price, 'currency', l.currency,
    'benefits', l.benefits, 'faq', l.faq, 'guarantee', l.guarantee, 'deliveryNote', l.delivery_note,
    'sections', l.sections, 'language', l.language, 'productName', p.name,
    'storeName', coalesce(s.name, ''),
    'images', coalesce((select jsonb_agg(i.value->>'path' order by i.ordinality)
                        from jsonb_array_elements(p.images) with ordinality i
                        where starts_with(i.value->>'path', l.owner_id::text || '/')), '[]'::jsonb))
  from public.landing_pages l
  join public.products p on p.id = l.product_id
  left join public.stores s on s.id = l.store_id
  where l.slug = p_slug and l.status = 'published' and p.status <> 'archived';
$function$
;
revoke all on function public.place_cod_order(text,text,text,text,text,integer,text,uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function public.place_cod_order(text,text,text,text,text,integer,text,uuid,text,text) to anon, authenticated;
revoke all on function public.public_page(text) from public, anon, authenticated, service_role;
grant execute on function public.public_page(text) to anon, authenticated;
revoke all on function public.place_store_order(text,jsonb,numeric,text,text,text,text,text,uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function public.place_store_order(text,jsonb,numeric,text,text,text,text,text,uuid,text,text) to anon, authenticated;
do $undo$ begin
  if exists (select 1 from pg_default_acl where defaclnamespace = 'public'::regnamespace and defaclobjtype = 'f' and defaclacl::text like '%service_role=X%') then
    grant execute on function public.place_cod_order(text,text,text,text,text,integer,text,uuid,text,text) to service_role;
    grant execute on function public.public_page(text) to service_role;
    grant execute on function public.place_store_order(text,jsonb,numeric,text,text,text,text,text,uuid,text,text) to service_role;
  end if;
end $undo$;
commit;
-- The task that retries the Google Sheets every five minutes, when pg_cron is there.
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then execute $c$select cron.unschedule(jobid) from cron.job where command ilike '%sheet%'$c$; end if; end $$;
