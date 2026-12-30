-- UGC and video projects in the database. Requires 0001-0004. Safe to run more than once.
-- Destroys no data: it only adds objects and removes one constraint.

-- The creator catalog lives in the app (src/lib/ugc/creators.ts), so public.ai_creators is empty
-- and the foreign key would reject every project.
alter table public.ugc_projects drop constraint if exists ugc_projects_creator_id_fkey;
-- The script as currently edited, so a draft can be reopened without creating a script version.
alter table public.ugc_projects add column if not exists script_sections jsonb;
create index if not exists ugc_projects_product_idx on public.ugc_projects (product_id);

create table if not exists public.video_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  title text not null,
  status text not null default 'draft' check (status in ('draft','queued','processing','completed','failed')),
  concept text not null check (concept in ('showcase','benefits','lifestyle','offer')),
  aspect_ratio text not null check (aspect_ratio in ('9:16','1:1','16:9')),
  duration_sec int not null check (duration_sec between 5 and 180),
  visual_style text not null,
  motion text not null,
  music text not null,
  captions boolean not null default true,
  notes text not null default '',
  image_ids jsonb not null default '[]',
  scenes jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists video_projects_owner_idx on public.video_projects (owner_id, updated_at desc);
create index if not exists video_projects_product_idx on public.video_projects (product_id);

alter table public.video_projects enable row level security;
drop policy if exists "video_projects_own" on public.video_projects;
create policy "video_projects_own" on public.video_projects for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid()));

-- The owner dashboard's project count now covers both kinds. Same columns as 0004.
create or replace function public.owner_stats()
returns table (users bigint, products bigint, ugc_projects bigint, credits_spent bigint, credits_granted bigint)
language sql security definer set search_path = public as $$
  select (select count(*) from auth.users),
         (select count(*) from public.products),
         (select count(*) from public.ugc_projects) + (select count(*) from public.video_projects),
         (select coalesce(-sum(amount), 0) from public.credit_transactions where transaction_type in ('spend', 'refund')),
         (select coalesce(sum(amount), 0) from public.credit_transactions where transaction_type = 'grant');
$$;
revoke all on function public.owner_stats() from public, anon, authenticated;
grant execute on function public.owner_stats() to service_role;
