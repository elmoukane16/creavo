-- Media library: a merchant's own images and videos, in private storage.
-- Additive and safe to run again. Product photos stay where they are; a product gets its own copy of a library file.

create table if not exists public.media_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  kind text not null check (kind in ('image', 'video')),
  origin text not null default 'upload' check (origin in ('upload', 'image-ad', 'generated')),
  folder text not null default '' check (char_length(folder) <= 60 and folder = btrim(folder)),
  product_id uuid references public.products (id) on delete set null,
  path text not null check (char_length(path) <= 300),
  thumb_path text check (char_length(thumb_path) <= 300),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime')),
  size_bytes bigint not null check (size_bytes between 1 and 26214400),
  width integer check (width > 0),
  height integer check (height > 0),
  seconds numeric(8,1) check (seconds >= 0),
  -- SHA-256 of the file, so the same file is never stored twice.
  hash text not null check (hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (owner_id, hash)
);
create index if not exists media_files_owner_idx on public.media_files (owner_id, created_at desc);
create index if not exists media_files_product_idx on public.media_files (product_id) where product_id is not null;

alter table public.media_files enable row level security;
drop policy if exists "media_files_own" on public.media_files;
create policy "media_files_own" on public.media_files for all using (owner_id = auth.uid())
  with check (owner_id = auth.uid()
    and split_part(path, '/', 1) = auth.uid()::text and (thumb_path is null or split_part(thumb_path, '/', 1) = auth.uid()::text)
    and (product_id is null or exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid())));

-- 300 MB a merchant: the free plan holds 1 GB for everyone. Uploads of one merchant are counted one after the other.
create or replace function public.check_media_space() returns trigger
language plpgsql set search_path = public as $$
declare used bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('media:' || new.owner_id::text, 0));
  select coalesce(sum(size_bytes), 0) into used from public.media_files where owner_id = new.owner_id;
  if used + new.size_bytes > 314572800 then
    raise exception 'MEDIA_FULL' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists media_files_space on public.media_files;
create trigger media_files_space before insert on public.media_files
for each row execute function public.check_media_space();

-- Private files, stored under "<user id>/<file>".
insert into storage.buckets (id, name, public) values ('media-library', 'media-library', false) on conflict (id) do nothing;
update storage.buckets set public = false, file_size_limit = 26214400,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']
where id = 'media-library';
drop policy if exists "media_library_select_own" on storage.objects;
create policy "media_library_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'media-library' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media_library_insert_own" on storage.objects;
create policy "media_library_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media-library' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media_library_delete_own" on storage.objects;
create policy "media_library_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'media-library' and (storage.foldername(name))[1] = auth.uid()::text);
