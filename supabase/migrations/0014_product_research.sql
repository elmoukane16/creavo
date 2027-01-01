-- Product research: what a merchant learns about a product in one country, and where each fact was seen.
-- Additive and safe to run again. Nothing here changes products, orders or customers.

create table if not exists public.product_research (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  target_country text not null check (char_length(target_country) between 1 and 60),
  category text not null default '' check (char_length(category) <= 60),
  stage text not null default 'idea' check (stage in ('idea', 'researching', 'chosen', 'rejected')),
  problem text not null default '' check (char_length(problem) <= 1000),
  solution text not null default '' check (char_length(solution) <= 1000),
  audience text not null default '' check (char_length(audience) <= 300),
  pain_points text[] not null default '{}' check (cardinality(pain_points) <= 10 and char_length(array_to_string(pain_points, '')) <= 1600),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  price numeric(12,2) check (price > 0),
  unit_cost numeric(12,2) check (unit_cost >= 0),
  delivery_cost numeric(12,2) check (delivery_cost >= 0),
  failed_cost numeric(12,2) check (failed_cost >= 0),
  ad_cost numeric(12,2) check (ad_cost >= 0),
  delivery_rate numeric(5,2) check (delivery_rate > 0 and delivery_rate <= 100),
  ratings jsonb not null default '{}' check (jsonb_typeof(ratings) = 'object' and char_length(ratings::text) <= 400),
  product_id uuid references public.products (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index if not exists product_research_owner_idx on public.product_research (owner_id, updated_at desc);

create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  research_id uuid not null,
  kind text not null check (kind in ('demand', 'competition', 'problem', 'supplier', 'price')),
  finding text not null check (char_length(btrim(finding)) between 3 and 500),
  url text not null check (url ~* '^https?://[^[:space:]]+$' and char_length(url) <= 2000),
  seen_on date not null default current_date,
  created_at timestamptz not null default now(),
  -- The pair keeps one merchant from writing on another merchant's research.
  foreign key (research_id, owner_id) references public.product_research (id, owner_id) on delete cascade
);
create index if not exists research_sources_research_idx on public.research_sources (research_id, created_at);

alter table public.product_research enable row level security;
drop policy if exists "product_research_own" on public.product_research;
create policy "product_research_own" on public.product_research for all using (owner_id = auth.uid())
  with check (owner_id = auth.uid()
    and (product_id is null or exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid())));

alter table public.research_sources enable row level security;
drop policy if exists "research_sources_own" on public.research_sources;
create policy "research_sources_own" on public.research_sources for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
