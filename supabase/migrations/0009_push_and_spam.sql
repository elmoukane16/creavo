-- Web push for new orders, stronger checkout spam protection, and order history with private notes.
-- No data is deleted. Safe to run again. Deploy the matching app straight after: the checkout now reports a
-- refusal in its result instead of raising it.

-- pg_net is Supabase's free extension for calling a URL after a commit. Without it, only the in-app bell works.
do $$ begin
  create extension if not exists pg_net;
exception when others then raise notice 'pg_net is not available: push notifications stay off';
end $$;

-- Devices that asked for notifications. --------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Only real browser push services, so the server can never be made to call another address.
  endpoint text not null unique check (char_length(endpoint) <= 2000 and endpoint ~
    '^https://(fcm\.googleapis\.com|[a-z0-9-]+\.google\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_+/=-]{20,200}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_+/=-]{8,100}$'),
  label text not null default '' check (char_length(label) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_owner_idx on public.push_subscriptions (owner_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_read_own on public.push_subscriptions;
create policy push_read_own on public.push_subscriptions for select to authenticated using (owner_id = auth.uid());
drop policy if exists push_delete_own on public.push_subscriptions;
create policy push_delete_own on public.push_subscriptions for delete to authenticated using (owner_id = auth.uid());
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- The only way to add a device. A browser has one address, so it moves to whoever is signed in on it now.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_label text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'sign_in_required'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
  if (select count(*) from public.push_subscriptions where owner_id = auth.uid()) >= 10
  then raise exception 'too_many_devices'; end if;
  insert into public.push_subscriptions (owner_id, endpoint, p256dh, auth, label)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(coalesce(p_label, ''), 80)) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Server-only settings. The app creates the signing keys itself; nobody types or sees them.
create table if not exists public.push_config (
  id boolean primary key default true check (id),
  vapid_public text,
  vapid_private text,
  hook_secret text not null default (gen_random_uuid()::text || gen_random_uuid()::text),
  site_url text not null default 'https://storavid-wtn2.netlify.app'
);
alter table public.push_config enable row level security; -- no policy: server only
revoke all on public.push_config from anon, authenticated;
grant select, update on public.push_config to service_role;
insert into public.push_config default values on conflict do nothing;

alter table public.orders add column if not exists pushed_at timestamptz;

-- After a buyer's order is committed, ask the app to notify the merchant. Never blocks the order.
create or replace function public.notify_new_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.push_config;
begin
  if not exists (select 1 from public.push_subscriptions where owner_id = new.owner_id) then return new; end if;
  select * into c from public.push_config;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 8000)'
    using c.site_url || '/api/push/notify', jsonb_build_object('orderId', new.id),
          jsonb_build_object('content-type', 'application/json', 'x-hook-secret', c.hook_secret);
  exception when others then null;
  end;
  return new;
end $$;
revoke all on function public.notify_new_order() from public, anon, authenticated;
drop trigger if exists orders_notify on public.orders;
create trigger orders_notify after insert on public.orders
for each row when (new.source = 'checkout') execute function public.notify_new_order();

-- Refused attempts are counted per network and page. -------------------------------------------
create table if not exists public.checkout_failures (
  bucket text not null,
  minute timestamptz not null default date_trunc('minute', now()),
  n integer not null default 1,
  primary key (bucket, minute)
);
alter table public.checkout_failures enable row level security; -- no policy: nobody reads it
revoke all on public.checkout_failures from anon, authenticated;
create index if not exists orders_network_idx on public.orders (owner_id, ip_hash, created_at) where ip_hash <> '';

-- Keep 0008's checkout as the inner step, then wrap it. Running 0008 again recreates the inner body,
-- which this moves aside again; running only this file again changes nothing here.
do $$
declare args constant text := '(text, text, text, text, text, integer, text, uuid, text, text)';
begin
  if (select prosrc from pg_proc where oid = to_regprocedure('public.place_cod_order' || args)) not like '%place_cod_order_core%' then
    execute 'drop function if exists public.place_cod_order_core' || args;
    execute 'alter function public.place_cod_order' || args || ' rename to place_cod_order_core';
  end if;
end $$;
revoke all on function public.place_cod_order_core(text, text, text, text, text, integer, text, uuid, text, text)
  from public, anon, authenticated;

create or replace function public.place_cod_order(
  p_slug text, p_name text, p_phone text, p_city text, p_address text, p_quantity integer, p_note text,
  p_request uuid, p_token text, p_trap text
) returns jsonb
language plpgsql security definer set search_path = public as $$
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
            where owner_id = v_owner and ip_hash = v_hash and created_at > now() - interval '1 day') >= 40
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
end $$;
revoke all on function public.place_cod_order(text, text, text, text, text, integer, text, uuid, text, text) from public;
grant execute on function public.place_cod_order(text, text, text, text, text, integer, text, uuid, text, text)
  to anon, authenticated;

-- What happened to each order, and the merchant's private notes. -------------------------------
create unique index if not exists orders_id_owner_key on public.orders (id, owner_id);
create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null default auth.uid(),
  kind text not null check (kind in ('created', 'status', 'note', 'call')),
  detail text not null default '' check (char_length(detail) <= 1000),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete cascade
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);
alter table public.order_events enable row level security;
drop policy if exists order_events_read on public.order_events;
create policy order_events_read on public.order_events for select to authenticated using (owner_id = auth.uid());
-- A merchant adds notes and call results; only the database writes the status history.
drop policy if exists order_events_add on public.order_events;
create policy order_events_add on public.order_events for insert to authenticated
  with check (owner_id = auth.uid() and kind in ('note', 'call'));
revoke all on public.order_events from anon, authenticated;
grant select, insert on public.order_events to authenticated;
grant all on public.order_events to service_role;

create or replace function public.log_order_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, owner_id, kind, detail) values (new.id, new.owner_id, 'created', new.status);
  elsif new.status is distinct from old.status then
    insert into public.order_events (order_id, owner_id, kind, detail) values (new.id, new.owner_id, 'status', new.status);
  end if;
  return new;
end $$;
revoke all on function public.log_order_event() from public, anon, authenticated;
drop trigger if exists orders_history on public.orders;
create trigger orders_history after insert or update of status on public.orders
for each row execute function public.log_order_event();
