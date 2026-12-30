-- Apply the files in this folder in order. They can be run again safely.
-- Run in the Supabase SQL editor (or `supabase db push`) when you connect a project, then add a
-- SupabaseProductRepository implementing src/lib/products/repository.ts.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  slug text not null,
  description text not null default '' check (char_length(description) <= 2000),
  image_paths text[] not null default '{}',          -- paths inside the product-images bucket
  price numeric(12,2) not null check (price > 0),
  compare_at_price numeric(12,2) check (compare_at_price is null or compare_at_price > price),
  currency text not null default 'USD',
  features text[] not null default '{}',
  benefits text[] not null default '{}',
  category text not null,
  target_country text not null,
  target_language text not null,
  target_audience text not null,
  marketing_tone text not null default 'Friendly',
  status text not null default 'active' check (status in ('active','draft','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create index if not exists products_owner_idx on public.products (owner_id, updated_at desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
for each row execute function public.touch_updated_at();

alter table public.products enable row level security;

drop policy if exists "products_select_own" on public.products;
create policy "products_select_own" on public.products for select using (owner_id = auth.uid());
drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products for insert with check (owner_id = auth.uid());
drop policy if exists "products_update_own" on public.products;
create policy "products_update_own" on public.products for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products for delete using (owner_id = auth.uid());

-- Storage: private bucket, files stored under "<user id>/<product id>/<file>".
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', false)
on conflict (id) do nothing;

drop policy if exists "product_images_select_own" on storage.objects;
create policy "product_images_select_own" on storage.objects for select
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "product_images_insert_own" on storage.objects;
create policy "product_images_insert_own" on storage.objects for insert
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "product_images_update_own" on storage.objects;
create policy "product_images_update_own" on storage.objects for update
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "product_images_delete_own" on storage.objects;
create policy "product_images_delete_own" on storage.objects for delete
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = auth.uid()::text);