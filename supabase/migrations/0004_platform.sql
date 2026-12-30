-- Profiles, categories, product columns, credit history and owner statistics.
-- Apply after 0001-0003. Safe to run again; nothing is dropped except policies and triggers it recreates.

-- Profiles ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  -- Informational only. It never grants unlimited credits; that is decided by OWNER_USER_ID on the server.
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- Column privileges: a user may change their name and picture, never their role or email.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

insert into public.profiles (id, email, full_name)
select id, coalesce(email, ''), coalesce(raw_user_meta_data ->> 'full_name', '') from auth.users
on conflict (id) do nothing;

-- Categories ---------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);
alter table public.categories enable row level security;
drop policy if exists "categories_own" on public.categories;
create policy "categories_own" on public.categories for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Products -----------------------------------------------------------------------
alter table public.products add column if not exists sku text;
alter table public.products add column if not exists images jsonb not null default '[]';
alter table public.products add column if not exists category_id uuid;
alter table public.products add column if not exists is_demo boolean not null default false;
-- The id a product had in the browser before it was copied here, so copying twice cannot duplicate it.
alter table public.products add column if not exists local_id text;
create unique index if not exists products_local_idx on public.products (owner_id, local_id);
create index if not exists products_category_idx on public.products (category_id);
-- The pair (category, owner) must match, so a product cannot point at another user's category.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_category_fk') then
    alter table public.products add constraint products_category_fk
      foreign key (category_id, owner_id) references public.categories (id, user_id) on delete set null (category_id);
  end if;
end $$;

-- Credit history -----------------------------------------------------------------
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  -- No foreign key: financial history outlives a deleted user.
  user_id uuid not null,
  amount integer not null,
  transaction_type text not null check (transaction_type in ('grant', 'spend', 'refund', 'adjustment')),
  description text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists credit_transactions_user_idx on public.credit_transactions (user_id, created_at desc);
alter table public.credit_transactions enable row level security;
drop policy if exists "read own transactions" on public.credit_transactions;
create policy "read own transactions" on public.credit_transactions for select using (user_id = auth.uid());
revoke insert, update, delete on public.credit_transactions from anon, authenticated;

-- Every balance change is logged, including manual grants made in the table editor.
create or replace function public.log_credit_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare delta integer := new.balance - case when tg_op = 'INSERT' then 0 else old.balance end;
declare reason text := coalesce(current_setting('storavid.credit_reason', true), '');
begin
  if delta <> 0 then
    insert into credit_transactions (user_id, amount, transaction_type, description)
    values (new.user_id, delta,
            case when reason = 'refund' then 'refund' when delta < 0 then 'spend' else 'grant' end,
            case when reason = 'refund' then 'Refund for a failed generation' when delta < 0 then 'AI generation' else 'Credits added' end);
  end if;
  return new;
end $$;
drop trigger if exists credit_accounts_log on public.credit_accounts;
create trigger credit_accounts_log after insert or update of balance on public.credit_accounts
for each row execute function public.log_credit_change();

create or replace function public.refund_credits(p_user uuid, p_amount integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('storavid.credit_reason', 'refund', true);
  update credit_accounts set balance = balance + greatest(p_amount, 0), updated_at = now() where user_id = p_user;
  perform set_config('storavid.credit_reason', '', true);
end $$;

-- Owner statistics (server only) ---------------------------------------------------
create or replace function public.owner_stats()
returns table (users bigint, products bigint, ugc_projects bigint, credits_spent bigint, credits_granted bigint)
language sql security definer set search_path = public as $$
  select (select count(*) from auth.users),
         (select count(*) from public.products),
         (select count(*) from public.ugc_projects),
         (select coalesce(-sum(amount), 0) from public.credit_transactions where transaction_type in ('spend', 'refund')),
         (select coalesce(sum(amount), 0) from public.credit_transactions where transaction_type = 'grant');
$$;
revoke all on function public.owner_stats() from public, anon, authenticated;
grant execute on function public.owner_stats() to service_role;
revoke all on function public.refund_credits(uuid, integer) from public, anon, authenticated;
grant execute on function public.refund_credits(uuid, integer) to service_role;

-- Product image limits, enforced by Storage itself.
update storage.buckets
set file_size_limit = 8388608, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'product-images';
