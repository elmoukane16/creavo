-- Before advertising: a store on every published page, new-order alerts and checkout spam protection.
-- No data is deleted. Safe to run again. Deploy the matching app straight after: the checkout function changes.

-- A published page always belongs to a store, so its orders do too. -------------------------
create or replace function public.require_page_store() returns trigger language plpgsql as $$
begin
  if new.status = 'published' and new.store_id is null then
    -- Deleting a store takes its pages offline instead of blocking the deletion.
    if tg_op = 'UPDATE' and old.status = 'published' and old.store_id is not null then new.status := 'draft';
    else raise exception 'store_required';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists landing_pages_store on public.landing_pages;
create trigger landing_pages_store before insert or update on public.landing_pages
for each row execute function public.require_page_store();

-- Alerts: a checkout order is unread until the merchant opens it. ----------------------------
alter table public.orders add column if not exists seen_at timestamptz;
alter table public.orders add column if not exists flags text[] not null default '{}';
alter table public.orders add column if not exists ip_hash text not null default '';
create index if not exists orders_unread_idx on public.orders (owner_id, created_at desc) where source = 'checkout' and seen_at is null;

-- Signed form tokens, so a submission can be timed on the server. ----------------------------
create table if not exists public.checkout_secret (
  id boolean primary key default true check (id),
  secret text not null default (gen_random_uuid()::text || gen_random_uuid()::text)
);
alter table public.checkout_secret enable row level security; -- no policy: nobody reads it
revoke all on public.checkout_secret from anon, authenticated;
insert into public.checkout_secret default values on conflict do nothing;

create or replace function public.checkout_signature(p_slug text, p_issued bigint) returns text
language sql stable security definer set search_path = public as $$
  select encode(sha256(convert_to(secret || ':' || p_issued || ':' || p_slug, 'UTF8')), 'hex') from public.checkout_secret;
$$;

create or replace function public.checkout_token(p_slug text) returns text
language sql stable security definer set search_path = public as $$
  select t.issued || '.' || public.checkout_signature(p_slug, t.issued)
  from (select floor(extract(epoch from now()))::bigint as issued) t;
$$;

-- The only way a visitor can write anything. Replaces the version from 0007. -----------------
drop function if exists public.place_cod_order(text, text, text, text, text, integer, text, uuid);

create or replace function public.place_cod_order(
  p_slug text, p_name text, p_phone text, p_city text, p_address text, p_quantity integer, p_note text,
  p_request uuid, p_token text, p_trap text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  page public.landing_pages;
  product text;
  placed public.orders;
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_name text := btrim(coalesce(p_name, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_address text := btrim(coalesce(p_address, ''));
  v_note text := btrim(coalesce(p_note, ''));
  issued bigint;
  age bigint;
  v_ip text := coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', '');
  v_hash text := '';
  v_flags text[] := '{}';
begin
  -- A field no person sees. Anything in it was typed by a script.
  if coalesce(p_trap, '') <> '' then raise exception 'rejected'; end if;

  if coalesce(p_token, '') !~ '^[0-9]{1,12}\.[0-9a-f]{64}$' then raise exception 'expired'; end if;
  issued := split_part(p_token, '.', 1)::bigint;
  if split_part(p_token, '.', 2) <> public.checkout_signature(p_slug, issued) then raise exception 'expired'; end if;
  age := floor(extract(epoch from now()))::bigint - issued;
  if age < 3 then raise exception 'too_fast'; end if;
  if age > 86400 then raise exception 'expired'; end if;

  select l.* into page from public.landing_pages l join public.products p on p.id = l.product_id
  where l.slug = p_slug and l.status = 'published' and p.status <> 'archived';
  if not found then raise exception 'page_unavailable'; end if;
  if char_length(v_name) not between 2 and 120 then raise exception 'invalid_name'; end if;
  if coalesce(p_phone, '') !~ '^[0-9+() .-]{6,30}$' or char_length(digits) not between 6 and 15
     or digits ~ '^(.)\1*$' then raise exception 'invalid_phone'; end if;
  if char_length(v_city) not between 2 and 80 then raise exception 'invalid_city'; end if;
  if char_length(v_address) not between 3 and 300 then raise exception 'invalid_address'; end if;
  if p_quantity is null or p_quantity not between 1 and 10 then raise exception 'invalid_quantity'; end if;
  if char_length(v_note) > 500 then raise exception 'invalid_note'; end if;

  if v_ip <> '' then
    select encode(sha256(convert_to(secret || v_ip, 'UTF8')), 'hex') into v_hash from public.checkout_secret;
  end if;

  -- One checkout at a time per page, so the checks below cannot be raced.
  perform pg_advisory_xact_lock(hashtext(page.id::text));

  -- The same form sent again, or the same order filled in again a few minutes later: one order.
  select * into placed from public.orders where page_id = page.id and (
    id = p_request or (status = 'pending' and created_at > now() - interval '10 minutes' and items = p_quantity
      and lower(address) = lower(v_address) and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits))
  order by created_at desc limit 1;

  if not found then
    -- Limits are generous: many buyers share one mobile network address.
    if (select count(*) from public.orders where page_id = page.id and created_at > now() - interval '1 hour'
          and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits) >= 3
       or (select count(*) from public.orders where owner_id = page.owner_id and source = 'checkout'
          and created_at > now() - interval '1 day' and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits) >= 8
       or (v_hash <> '' and (select count(*) from public.orders where page_id = page.id and ip_hash = v_hash
          and created_at > now() - interval '1 hour') >= 15)
       or (select count(*) from public.orders where page_id = page.id and created_at > now() - interval '1 hour') >= 100
    then raise exception 'too_many_orders'; end if;

    -- Suspicious orders are still accepted, and marked for the merchant to check.
    if exists (select 1 from public.orders where owner_id = page.owner_id and created_at > now() - interval '1 day'
                 and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits)
    then v_flags := v_flags || 'repeat_phone'::text; end if;
    if concat_ws(' ', v_name, v_city, v_address, v_note) ~* '(https?://|www\.|<a )' then v_flags := v_flags || 'link_in_text'::text; end if;
    if age < 8 then v_flags := v_flags || 'very_fast'::text; end if;
    if v_hash <> '' and (select count(*) from public.orders where owner_id = page.owner_id and ip_hash = v_hash
          and created_at > now() - interval '1 day') >= 3
    then v_flags := v_flags || 'same_network'::text; end if;

    select name into product from public.products where id = page.product_id;
    insert into public.orders (id, owner_id, store_id, page_id, product_name, reference, customer_name, customer_contact,
                               city, address, note, items, total, currency, source, flags, ip_hash)
    values (p_request, page.owner_id, page.store_id, page.id, product, 'SF-' || upper(substr(md5(p_request::text), 1, 8)),
            v_name, btrim(p_phone), v_city, v_address, v_note, p_quantity, page.price * p_quantity,
            page.currency, 'checkout', v_flags, v_hash)
    returning * into placed;
  end if;
  return jsonb_build_object('reference', placed.reference, 'total', placed.total, 'currency', placed.currency);
end $$;

revoke all on function public.checkout_signature(text, bigint) from public, anon, authenticated;
revoke all on function public.checkout_token(text),
  public.place_cod_order(text, text, text, text, text, integer, text, uuid, text, text) from public;
grant execute on function public.checkout_token(text),
  public.place_cod_order(text, text, text, text, text, integer, text, uuid, text, text) to anon, authenticated;
