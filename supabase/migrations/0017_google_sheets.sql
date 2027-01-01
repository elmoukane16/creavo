-- Google Sheets: each shop can send its orders to its own Sheet. One way only, from STORAVID to the Sheet.
-- Additive and safe to run again. Requires 0009 (push_config holds the site address and the secret the database calls it with).
-- An order is put on a waiting list in the same step as it is saved; talking to Google happens later, on the site.

-- One account per Sheet. A row here means the account proved, with a code pasted in the Sheet, that the Sheet is its own.
create table if not exists public.sheet_claims (
  spreadsheet_id text primary key check (spreadsheet_id ~ '^[A-Za-z0-9_-]{20,120}$'),
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (spreadsheet_id, owner_id)
);

create table if not exists public.sheet_proofs (
  owner_id uuid not null references auth.users (id) on delete cascade,
  spreadsheet_id text not null check (spreadsheet_id ~ '^[A-Za-z0-9_-]{20,120}$'),
  code text not null,
  tries integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (owner_id, spreadsheet_id)
);

create table if not exists public.sheet_connections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  -- Empty: the orders that belong to no shop.
  store_id uuid,
  spreadsheet_id text not null,
  title text not null default '',
  tab_id bigint not null,
  tab_name text not null default '',
  language text not null default 'fr' check (language in ('fr', 'en')),
  state text not null default 'connected' check (state in ('connected', 'error', 'paused')),
  error text not null default '',
  last_synced_at timestamptz,
  -- Only one request at a time writes to a Sheet, so a line is never added twice.
  lease uuid,
  busy_until timestamptz not null default '-infinity',
  created_at timestamptz not null default now(),
  unique nulls not distinct (owner_id, store_id),
  unique (spreadsheet_id, tab_id),
  -- The pairs keep a merchant away from another merchant's shop or Sheet.
  foreign key (store_id, owner_id) references public.stores (id, owner_id) on delete cascade,
  foreign key (spreadsheet_id, owner_id) references public.sheet_claims (spreadsheet_id, owner_id) on delete cascade
);

-- What still has to be written. One line per order and Sheet, however many times the order changes meanwhile.
create table if not exists public.sheet_jobs (
  id bigint generated always as identity primary key,
  connection_id uuid not null references public.sheet_connections (id) on delete cascade,
  owner_id uuid not null,
  order_id uuid not null,
  action text not null default 'write' check (action in ('write', 'moved', 'deleted')),
  version integer not null default 1,
  tries integer not null default 0,
  -- Empty once every automatic try was used: the merchant presses "Resend failures".
  next_at timestamptz default now(),
  error text not null default '',
  created_at timestamptz not null default now(),
  unique (connection_id, order_id)
);
create index if not exists sheet_jobs_due_idx on public.sheet_jobs (next_at) where next_at is not null;

-- The order number each order was written with, kept after a disconnection so a Sheet connected again gets no second line.
create table if not exists public.sheet_rows (
  spreadsheet_id text not null,
  tab_id bigint not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid not null,
  number text not null,
  primary key (spreadsheet_id, tab_id, owner_id, order_id),
  unique (spreadsheet_id, tab_id, owner_id, number)
);

-- Access: a merchant may read their own list. Every change goes through the site, which checks the Sheet first.
alter table public.sheet_claims enable row level security;
alter table public.sheet_proofs enable row level security;
alter table public.sheet_connections enable row level security;
alter table public.sheet_jobs enable row level security;
alter table public.sheet_rows enable row level security;
revoke all on public.sheet_claims, public.sheet_proofs, public.sheet_connections, public.sheet_jobs, public.sheet_rows from anon, authenticated;
grant select (id, owner_id, store_id, spreadsheet_id, title, tab_id, tab_name, language, state, error, last_synced_at, created_at)
  on public.sheet_connections to authenticated;
grant select (id, connection_id, owner_id, order_id, tries, next_at, error, created_at) on public.sheet_jobs to authenticated;
grant all on public.sheet_claims, public.sheet_proofs, public.sheet_connections, public.sheet_jobs, public.sheet_rows to service_role;
drop policy if exists sheet_connections_read on public.sheet_connections;
create policy sheet_connections_read on public.sheet_connections for select to authenticated using (owner_id = auth.uid());
drop policy if exists sheet_jobs_read on public.sheet_jobs;
create policy sheet_jobs_read on public.sheet_jobs for select to authenticated using (owner_id = auth.uid());

-- A Sheet nobody uses any more is free again.
create or replace function public.free_sheet_claim() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.sheet_claims c where c.spreadsheet_id = old.spreadsheet_id and c.owner_id = old.owner_id
    and not exists (select 1 from public.sheet_connections s where s.spreadsheet_id = old.spreadsheet_id);
  return null;
end $$;
drop trigger if exists sheet_connections_free on public.sheet_connections;
create trigger sheet_connections_free after delete or update of spreadsheet_id on public.sheet_connections
for each row execute function public.free_sheet_claim();

-- Waking the site ------------------------------------------------------------------------------------------------

-- Asks the site to send what is waiting. Sent by pg_net after the order is saved; any problem here is ignored.
create or replace function public.kick_sheet_sync() returns void
language plpgsql security definer set search_path = public as $$
declare c public.push_config;
begin
  select * into c from public.push_config;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 8000)'
  using c.site_url || '/api/sheets/sync', '{}'::jsonb,
        jsonb_build_object('content-type', 'application/json', 'x-hook-secret', c.hook_secret);
exception when others then null;
end $$;

create or replace function public.queue_sheet_job(p_connection uuid, p_owner uuid, p_order uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare waking boolean;
begin
  -- One call is enough for orders that arrive together: whoever sends the first also sends the others.
  waking := exists (select 1 from public.sheet_jobs j where j.connection_id = p_connection and j.order_id <> p_order
                    and j.next_at between now() - interval '30 seconds' and now());
  insert into public.sheet_jobs (connection_id, owner_id, order_id, action) values (p_connection, p_owner, p_order, p_action)
  on conflict (connection_id, order_id) do update
    set action = excluded.action, version = public.sheet_jobs.version + 1, tries = 0, next_at = now(), error = '';
  if not waking then perform public.kick_sheet_sync(); end if;
end $$;

-- After an order is saved, changed or deleted. Whatever goes wrong here, the order itself is kept.
create or replace function public.queue_order_for_sheet() returns trigger
language plpgsql security definer set search_path = public as $$
declare target uuid; previous uuid;
begin
  if tg_op = 'UPDATE' and old.store_id is not null and new.store_id is null
     and not exists (select 1 from public.stores where id = old.store_id) then return null; end if; -- the shop itself was deleted
  if tg_op <> 'DELETE' then
    select id into target from public.sheet_connections
    where owner_id = new.owner_id and store_id is not distinct from new.store_id; -- also while paused: it goes when resumed
    if target is not null then perform public.queue_sheet_job(target, new.owner_id, new.id, 'write'); end if;
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.store_id is distinct from new.store_id) then
    -- The line stays in the Sheet it was written to, and says what happened to the order.
    select c.id into previous from public.sheet_connections c
    join public.sheet_rows r on r.spreadsheet_id = c.spreadsheet_id and r.tab_id = c.tab_id and r.owner_id = c.owner_id and r.order_id = old.id
    where c.owner_id = old.owner_id and c.store_id is not distinct from old.store_id;
    if previous is not null then
      perform public.queue_sheet_job(previous, old.owner_id, old.id, case when tg_op = 'DELETE' then 'deleted' else 'moved' end);
    else
      delete from public.sheet_jobs j using public.sheet_connections c
      where j.order_id = old.id and c.id = j.connection_id and c.owner_id = old.owner_id and c.store_id is not distinct from old.store_id;
    end if;
  end if;
  return null;
exception when others then return null;
end $$;
drop trigger if exists orders_sheet on public.orders;
create trigger orders_sheet after insert or delete on public.orders
for each row execute function public.queue_order_for_sheet();
drop trigger if exists orders_sheet_change on public.orders;
create trigger orders_sheet_change after update on public.orders for each row
when ((old.store_id, old.reference, old.customer_name, old.customer_contact, old.city, old.address, old.product_name, old.items, old.total, old.currency, old.status, old.note)
  is distinct from
      (new.store_id, new.reference, new.customer_name, new.customer_contact, new.city, new.address, new.product_name, new.items, new.total, new.currency, new.status, new.note))
execute function public.queue_order_for_sheet();

-- Every five minutes: wakes the site only when something is waiting, so a quiet day costs nothing.
create or replace function public.retry_sheet_jobs() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.sheet_proofs where created_at < now() - interval '2 days';
  if exists (select 1 from public.sheet_jobs j join public.sheet_connections c on c.id = j.connection_id
             where j.next_at <= now() and c.state <> 'paused' and c.busy_until < now())
  then perform public.kick_sheet_sync(); end if;
end $$;
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('storavid-sheets', '*/5 * * * *', 'select public.retry_sheet_jobs()');
exception when others then raise notice 'pg_cron is not available: waiting orders are sent with the next order';
end $$;

-- What the site may ask. None of this can be called by a visitor or a merchant directly. -----------------------

create or replace function public.sheet_start(p_owner uuid, p_sheet text) returns jsonb
language plpgsql set search_path = public as $$
declare proof public.sheet_proofs;
begin
  if exists (select 1 from public.sheet_claims where spreadsheet_id = p_sheet and owner_id = p_owner) then return '{"owned": true}'; end if;
  insert into public.sheet_proofs (owner_id, spreadsheet_id, code)
  values (p_owner, p_sheet, 'STORAVID-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)))
  on conflict (owner_id, spreadsheet_id) do update
    set code = case when public.sheet_proofs.created_at < now() - interval '1 day' then excluded.code else public.sheet_proofs.code end,
        tries = case when public.sheet_proofs.created_at < now() - interval '1 day' then 0 else public.sheet_proofs.tries end,
        created_at = case when public.sheet_proofs.created_at < now() - interval '1 day' then now() else public.sheet_proofs.created_at end
  returning * into proof;
  return jsonb_build_object('code', proof.code);
end $$;

-- The code to look for, or "owned" when this account already proved this Sheet is its own.
create or replace function public.sheet_proof(p_owner uuid, p_sheet text) returns jsonb
language plpgsql set search_path = public as $$
declare proof public.sheet_proofs;
begin
  if exists (select 1 from public.sheet_claims where spreadsheet_id = p_sheet and owner_id = p_owner) then return '{"owned": true}'; end if;
  if (select coalesce(sum(tries), 0) from public.sheet_proofs where owner_id = p_owner and created_at > now() - interval '1 day') >= 100
  then return '{"error": "too_many"}'; end if;
  update public.sheet_proofs set tries = tries + 1
  where owner_id = p_owner and spreadsheet_id = p_sheet and created_at > now() - interval '1 day' returning * into proof;
  if not found then return '{"error": "code_expired"}'; end if;
  return jsonb_build_object('code', proof.code);
end $$;

-- Called once the code was read in the Sheet. A Sheet in use by another account stays theirs.
create or replace function public.sheet_claim(p_owner uuid, p_sheet text) returns jsonb
language plpgsql set search_path = public as $$
begin
  delete from public.sheet_claims c where c.spreadsheet_id = p_sheet and c.owner_id <> p_owner
    and not exists (select 1 from public.sheet_connections s where s.spreadsheet_id = p_sheet);
  insert into public.sheet_claims (spreadsheet_id, owner_id) values (p_sheet, p_owner) on conflict do nothing;
  if not exists (select 1 from public.sheet_claims where spreadsheet_id = p_sheet and owner_id = p_owner) then return '{"error": "sheet_taken"}'; end if;
  delete from public.sheet_proofs where owner_id = p_owner and spreadsheet_id = p_sheet;
  return '{"owned": true}';
end $$;

create or replace function public.sheet_connect(
  p_owner uuid, p_id uuid, p_store uuid, p_sheet text, p_title text, p_tab bigint, p_tab_name text, p_language text, p_only_check boolean default false
) returns jsonb
language plpgsql set search_path = public as $$
declare kept public.sheet_connections; made uuid;
begin
  if not exists (select 1 from public.sheet_claims where spreadsheet_id = p_sheet and owner_id = p_owner) then return '{"error": "not_proven"}'; end if;
  if p_store is not null and not exists (select 1 from public.stores where id = p_store and owner_id = p_owner) then return '{"error": "store_unknown"}'; end if;
  if exists (select 1 from public.sheet_connections where owner_id = p_owner and store_id is not distinct from p_store and id is distinct from p_id)
  then return '{"error": "store_taken"}'; end if;
  if exists (select 1 from public.sheet_connections where spreadsheet_id = p_sheet and tab_id = p_tab and id is distinct from p_id)
  then return '{"error": "tab_taken"}'; end if;
  if p_id is not null and not exists (select 1 from public.sheet_connections where id = p_id and owner_id = p_owner) then return '{"error": "not_found"}'; end if;
  if p_only_check then return '{}'; end if; -- asked before anything is written in the Sheet
  if p_id is null then
    insert into public.sheet_connections (owner_id, store_id, spreadsheet_id, title, tab_id, tab_name, language)
    values (p_owner, p_store, p_sheet, left(p_title, 300), p_tab, left(p_tab_name, 200), p_language) returning id into made;
    return jsonb_build_object('id', made);
  end if;
  select * into kept from public.sheet_connections where id = p_id and owner_id = p_owner for no key update;
  if not found then return '{"error": "not_found"}'; end if;
  -- What was waiting belongs to the shop or the Sheet it was meant for.
  if kept.store_id is distinct from p_store or kept.spreadsheet_id <> p_sheet or kept.tab_id <> p_tab then
    delete from public.sheet_jobs where connection_id = p_id;
  end if;
  update public.sheet_connections set store_id = p_store, spreadsheet_id = p_sheet, title = left(p_title, 300), tab_id = p_tab,
    tab_name = left(p_tab_name, 200), language = p_language, state = 'connected', error = '', lease = null, busy_until = '-infinity'
  where id = p_id;
  return jsonb_build_object('id', p_id);
exception when unique_violation then return '{"error": "tab_taken"}';
end $$;

create or replace function public.sheet_change(p_owner uuid, p_id uuid, p_action text) returns jsonb
language plpgsql set search_path = public as $$
declare c public.sheet_connections; n integer := 0;
begin
  select * into c from public.sheet_connections where id = p_id and owner_id = p_owner for no key update;
  if not found then return '{"error": "not_found"}'; end if;
  if p_action = 'disconnect' then
    delete from public.sheet_connections where id = p_id;
  elsif p_action = 'pause' then
    update public.sheet_connections set state = 'paused', error = '' where id = p_id;
  elsif p_action = 'resume' then
    update public.sheet_connections set state = 'connected', error = '' where id = p_id;
    update public.sheet_jobs set next_at = now(), tries = 0 where connection_id = p_id;
  elsif p_action = 'retry' then
    update public.sheet_jobs set next_at = now(), tries = 0 where connection_id = p_id;
    get diagnostics n = row_count;
  elsif p_action = 'backfill' then
    insert into public.sheet_jobs (connection_id, owner_id, order_id)
    select p_id, p_owner, o.id from public.orders o
    where o.owner_id = p_owner and o.store_id is not distinct from c.store_id order by o.created_at, o.id
    on conflict (connection_id, order_id) do nothing;
    get diagnostics n = row_count;
  else return '{"error": "not_found"}';
  end if;
  return jsonb_build_object('id', p_id, 'count', n);
end $$;

-- Hands one Sheet and its waiting orders to one request, for a minute.
create or replace function public.take_sheet_jobs(p_id uuid default null, p_limit integer default 200) returns jsonb
language plpgsql set search_path = public as $$
declare c public.sheet_connections; j record; o public.orders; jobs jsonb := '[]'; wanted text; before text; country text; product text;
begin
  select s.* into c from public.sheet_connections s
  where s.state <> 'paused' and s.busy_until < now() and (p_id is null or s.id = p_id)
    and exists (select 1 from public.sheet_jobs w where w.connection_id = s.id and w.next_at <= now())
  order by (select min(w.next_at) from public.sheet_jobs w where w.connection_id = s.id) limit 1
  for no key update skip locked;
  if not found then return null; end if;
  update public.sheet_connections set lease = gen_random_uuid(), busy_until = now() + interval '60 seconds' where id = c.id returning * into c;
  for j in select * from public.sheet_jobs where connection_id = c.id and next_at <= now() order by id limit least(greatest(p_limit, 1), 500) loop
    select number into before from public.sheet_rows
    where spreadsheet_id = c.spreadsheet_id and tab_id = c.tab_id and owner_id = c.owner_id and order_id = j.order_id;
    if j.action <> 'write' then
      jobs := jobs || jsonb_build_object('id', j.id, 'version', j.version, 'action', j.action, 'orderId', j.order_id, 'number', before);
      continue;
    end if;
    -- The shop is checked again here: an order is only ever handed over for the Sheet of its own shop.
    select * into o from public.orders where id = j.order_id and owner_id = c.owner_id and store_id is not distinct from c.store_id;
    if not found then delete from public.sheet_jobs where id = j.id; continue; end if;
    -- An order keeps the number its line was written with: that number is how the line is found again.
    wanted := coalesce(before, nullif(btrim(o.reference), ''), 'ST-' || upper(left(o.id::text, 8)));
    -- Two orders typed by hand may carry the same number; each still keeps its own line.
    if exists (select 1 from public.sheet_rows where spreadsheet_id = c.spreadsheet_id and tab_id = c.tab_id and owner_id = c.owner_id and number = wanted and order_id <> o.id)
    then wanted := wanted || '-' || upper(left(o.id::text, 8)); end if;
    insert into public.sheet_rows (spreadsheet_id, tab_id, owner_id, order_id, number) values (c.spreadsheet_id, c.tab_id, c.owner_id, o.id, wanted)
    on conflict do nothing;
    -- The country is the one the product is sold in, as in Statistics: buyers give a city, not a country.
    select p.target_country into country from public.landing_pages l join public.products p on p.id = l.product_id where l.id = o.page_id;
    product := o.product_name;
    if o.channel = 'store' then
      select string_agg(i.name || ' ×' || i.quantity, ', ' order by i.position) into product from public.order_items i where i.order_id = o.id;
      select p.target_country into country from public.order_items i join public.products p on p.id = i.product_id where i.order_id = o.id order by i.position limit 1;
    end if;
    jobs := jobs || jsonb_build_object('id', j.id, 'version', j.version, 'action', 'write', 'orderId', o.id, 'number', wanted,
      'order', jsonb_build_object('createdAt', case when o.source = 'manual' then o.ordered_on::text else to_char(o.created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') end,
        'name', o.customer_name, 'phone', o.customer_contact, 'city', o.city, 'address', o.address, 'country', coalesce(country, ''),
        'product', coalesce(product, o.product_name), 'quantity', o.items, 'total', o.total, 'currency', o.currency, 'status', o.status, 'note', o.note));
  end loop;
  return jsonb_build_object('id', c.id, 'lease', c.lease, 'spreadsheetId', c.spreadsheet_id, 'tabId', c.tab_id, 'jobs', jobs);
end $$;

-- Records how it went. p_done lists the jobs that are written; p_error is empty when everything worked.
create or replace function public.finish_sheet_jobs(p_id uuid, p_lease uuid, p_done jsonb, p_error text, p_tab_name text, p_touched jsonb default '[]') returns jsonb
language plpgsql set search_path = public as $$
declare c public.sheet_connections; left_over boolean;
begin
  select * into c from public.sheet_connections where id = p_id and lease = p_lease for no key update;
  if not found then return '{"error": "not_found"}'; end if;
  -- Lines of other orders that were written for an instant while the Sheet was being sorted: written once more, to be sure.
  insert into public.sheet_jobs (connection_id, owner_id, order_id)
  select p_id, c.owner_id, r.order_id from public.sheet_rows r
  where r.spreadsheet_id = c.spreadsheet_id and r.tab_id = c.tab_id and r.owner_id = c.owner_id and (r.number in (select jsonb_array_elements_text(p_touched)) or '''' || r.number in (select jsonb_array_elements_text(p_touched)))
  on conflict (connection_id, order_id) do update set version = public.sheet_jobs.version + 1, next_at = now();
  if p_error = '' then
    delete from public.sheet_jobs w using jsonb_array_elements(p_done) d where w.connection_id = p_id and w.id = (d->>'id')::bigint and w.version = (d->>'version')::integer;
    -- The Sheet answers again, so everything that was waiting goes too.
    update public.sheet_jobs set next_at = now(), tries = 0, error = '' where connection_id = p_id and (next_at is null or next_at > now());
    update public.sheet_connections set state = case when state = 'paused' then 'paused' else 'connected' end, error = '', last_synced_at = now(),
      tab_name = coalesce(nullif(left(p_tab_name, 200), ''), tab_name), lease = null, busy_until = '-infinity'
    where id = p_id;
    left_over := exists (select 1 from public.sheet_jobs where connection_id = p_id and next_at <= now());
    if left_over and c.state <> 'paused' then perform public.kick_sheet_sync(); end if;
  else
    update public.sheet_jobs w set tries = w.tries + 1, error = left(p_error, 60),
      next_at = now() + ((array[1, 5, 15, 60, 180, 360, 720])[w.tries + 1]) * interval '1 minute' -- empty after the last one
    from jsonb_array_elements(p_done) d where w.connection_id = p_id and w.id = (d->>'id')::bigint and w.version = (d->>'version')::integer;
    update public.sheet_connections set state = case when state = 'paused' then 'paused' else 'error' end, error = left(p_error, 60), lease = null, busy_until = '-infinity'
    where id = p_id;
  end if;
  return '{}';
end $$;

-- The result of "Test", when no order is waiting.
create or replace function public.sheet_tested(p_owner uuid, p_id uuid, p_error text, p_title text, p_tab_name text) returns jsonb
language sql set search_path = public as $$
  update public.sheet_connections set state = case when state = 'paused' then 'paused' when p_error = '' then 'connected' else 'error' end, error = left(p_error, 60),
    title = coalesce(nullif(left(p_title, 300), ''), title), tab_name = coalesce(nullif(left(p_tab_name, 200), ''), tab_name)
  where id = p_id and owner_id = p_owner;
  select '{}'::jsonb;
$$;

revoke all on function public.free_sheet_claim(), public.kick_sheet_sync(), public.queue_sheet_job(uuid, uuid, uuid, text), public.queue_order_for_sheet(),
  public.retry_sheet_jobs(), public.sheet_start(uuid, text), public.sheet_proof(uuid, text), public.sheet_claim(uuid, text),
  public.sheet_connect(uuid, uuid, uuid, text, text, bigint, text, text, boolean), public.sheet_change(uuid, uuid, text), public.take_sheet_jobs(uuid, integer),
  public.finish_sheet_jobs(uuid, uuid, jsonb, text, text, jsonb), public.sheet_tested(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.kick_sheet_sync(), public.sheet_start(uuid, text), public.sheet_proof(uuid, text), public.sheet_claim(uuid, text),
  public.sheet_connect(uuid, uuid, uuid, text, text, bigint, text, text, boolean), public.sheet_change(uuid, uuid, text), public.take_sheet_jobs(uuid, integer),
  public.finish_sheet_jobs(uuid, uuid, jsonb, text, text, jsonb), public.sheet_tested(uuid, uuid, text, text, text) to service_role;
