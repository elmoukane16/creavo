-- PREPARED, NOT APPLIED. Requires 0001_products.sql. Mirrors the local IndexedDB models in
-- src/lib/ugc/types.ts. Every table is owner-scoped with Row Level Security.

-- AI creator catalog: read-only for signed-in users, managed with the service role.
create table if not exists public.ai_creators (
  id text primary key,
  name text not null,
  gender text not null check (gender in ('female','male')),
  age_range text not null,
  style text not null,
  languages text[] not null default '{}',
  voice_available boolean not null default false,
  is_placeholder boolean not null default true,   -- true = generic demo avatar, never a real person
  preview_path text,
  created_at timestamptz not null default now()
);
alter table public.ai_creators enable row level security;
drop policy if exists "creators_read" on public.ai_creators;
create policy "creators_read" on public.ai_creators for select to authenticated using (true);

create table if not exists public.ugc_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  title text not null,
  creator_id text not null references public.ai_creators (id),
  video_type text not null,
  language text not null,
  voice_id text not null,
  voice_speed numeric(3,2) not null default 1.0,
  voice_tone text not null,
  voice_accent text,
  aspect_ratio text not null check (aspect_ratio in ('9:16','1:1','16:9')),
  duration_sec int not null check (duration_sec between 5 and 180),
  subtitles boolean not null default true,
  background text not null,
  script_id uuid,
  script_text text not null,
  status text not null default 'draft' check (status in ('draft','queued','processing','completed','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ugc_scripts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  version int not null,
  language text not null,
  video_type text not null,
  sections jsonb not null,                         -- { hook, problem, product (= "Solution" in the UI), benefits, cta }
  source text not null check (source in ('manual','outline','ai')),
  created_at timestamptz not null default now(),
  unique (product_id, version)
);

create table if not exists public.video_generation_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.ugc_projects (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  provider text,
  external_id text,
  status text not null default 'queued' check (status in ('queued','processing','completed','failed')),
  error_code text,
  error text,
  attempts int not null default 0,
  asset_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.generated_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  project_id uuid references public.ugc_projects (id) on delete cascade,
  kind text not null check (kind in ('video','image','copy','landing-page')),
  source text not null,
  title text not null,
  status text not null default 'completed',
  storage_path text,                               -- path in a private bucket; sign URLs on read
  thumbnail_path text,
  body text,
  duration_sec int,
  language text,
  credits_used int,
  created_at timestamptz not null default now()
);

create index if not exists ugc_projects_owner_idx on public.ugc_projects (owner_id, created_at desc);
create index if not exists ugc_scripts_product_idx on public.ugc_scripts (product_id, version desc);
create index if not exists jobs_project_idx on public.video_generation_jobs (project_id, created_at desc);
create index if not exists assets_product_idx on public.generated_assets (product_id, created_at desc);

alter table public.ugc_projects enable row level security;
alter table public.ugc_scripts enable row level security;
alter table public.video_generation_jobs enable row level security;
alter table public.generated_assets enable row level security;

-- A row is only writable when the product it references belongs to the same user.
drop policy if exists "projects_own" on public.ugc_projects;
create policy "projects_own" on public.ugc_projects for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid()));
drop policy if exists "scripts_own" on public.ugc_scripts;
create policy "scripts_own" on public.ugc_scripts for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid()));
drop policy if exists "assets_own" on public.generated_assets;
create policy "assets_own" on public.generated_assets for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid()));

-- Jobs are readable by their owner but only written by the server (service role) after the
-- provider responds, so clients cannot forge a "completed" status.
drop policy if exists "jobs_read_own" on public.video_generation_jobs;
create policy "jobs_read_own" on public.video_generation_jobs for select using (owner_id = auth.uid());