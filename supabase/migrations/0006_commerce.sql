-- Stores, orders, and generated assets saved to the account. Requires 0001-0005. Safe to run more than once.
-- Destroys no data: it adds two tables and one column, and removes one constraint.

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  domain text not null default '' check (char_length(domain) <= 200),
  platform text not null default '' check (char_length(platform) <= 60),
  currency text not null default 'USD' check (char_length(currency) = 3),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index if not exists stores_owner_idx on public.stores (owner_id, created_at desc);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  store_id uuid,
  reference text not null default '' check (char_length(reference) <= 60),
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  customer_contact text not null default '' check (char_length(customer_contact) <= 200),
  items integer not null default 1 check (items > 0),
  total numeric(12, 2) not null check (total >= 0),
  currency text not null check (char_length(currency) = 3),
  status text not null default 'pending' check (status in ('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  payment text not null default 'unpaid' check (payment in ('unpaid', 'paid', 'refunded')),
  ordered_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The pair (store, owner) must match, so an order cannot point at another user's store.
  foreign key (store_id, owner_id) references public.stores (id, owner_id) on delete set null (store_id)
);
create index if not exists orders_owner_idx on public.orders (owner_id, ordered_on desc, created_at desc);
create index if not exists orders_store_idx on public.orders (store_id);

alter table public.stores enable row level security;
alter table public.orders enable row level security;
drop policy if exists "stores_own" on public.stores;
create policy "stores_own" on public.stores for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "orders_own" on public.orders;
create policy "orders_own" on public.orders for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop trigger if exists stores_touch on public.stores;
create trigger stores_touch before update on public.stores for each row execute function public.touch_updated_at();
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- public.generated_assets and its policy come from 0002. A provider returns a link, and the asset may
-- belong to a UGC or a video project, so it cannot reference only the UGC table.
alter table public.generated_assets add column if not exists external_url text;
alter table public.generated_assets drop constraint if exists generated_assets_project_id_fkey;
