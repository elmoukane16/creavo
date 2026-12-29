-- Credit balances and AI usage log. Only the server (service role) may write to either.

create table if not exists public.credit_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- No foreign key: the financial record must outlive a deleted user.
  user_id uuid not null,
  feature text not null,
  provider text not null,
  status text not null check (status in ('succeeded', 'failed')),
  credits_charged integer not null default 0,
  unlimited boolean not null default false,
  units integer not null default 1,
  estimated_cost_usd numeric(12, 6),
  external_id text
);

create index if not exists ai_usage_created_idx on public.ai_usage (created_at desc);
create index if not exists ai_usage_job_idx on public.ai_usage (user_id, external_id);

alter table public.credit_accounts enable row level security;
alter table public.ai_usage enable row level security;

drop policy if exists "read own balance" on public.credit_accounts;
create policy "read own balance" on public.credit_accounts for select using (auth.uid() = user_id);
drop policy if exists "read own usage" on public.ai_usage;
create policy "read own usage" on public.ai_usage for select using (auth.uid() = user_id);

-- Single statement, so two simultaneous requests cannot spend the same credits.
create or replace function public.spend_credits(p_user uuid, p_amount integer)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_amount <= 0 then return false; end if;
  update credit_accounts set balance = balance - p_amount, updated_at = now()
    where user_id = p_user and balance >= p_amount;
  return found;
end $$;

create or replace function public.refund_credits(p_user uuid, p_amount integer)
returns void language sql security definer set search_path = public as $$
  update credit_accounts set balance = balance + greatest(p_amount, 0), updated_at = now() where user_id = p_user;
$$;

create or replace function public.ai_usage_summary()
returns table (feature text, generations bigint, failed bigint, credits_charged bigint, estimated_cost_usd numeric, uncosted bigint)
language sql security definer set search_path = public as $$
  select u.feature,
         count(*) filter (where u.status = 'succeeded'),
         count(*) filter (where u.status = 'failed'),
         coalesce(sum(u.credits_charged), 0),
         sum(u.estimated_cost_usd),
         count(*) filter (where u.status = 'succeeded' and u.estimated_cost_usd is null)
  from ai_usage u group by u.feature order by u.feature;
$$;

revoke all on function public.spend_credits(uuid, integer) from public, anon, authenticated;
revoke all on function public.refund_credits(uuid, integer) from public, anon, authenticated;
revoke all on function public.ai_usage_summary() from public, anon, authenticated;
grant execute on function public.spend_credits(uuid, integer) to service_role;
grant execute on function public.refund_credits(uuid, integer) to service_role;
grant execute on function public.ai_usage_summary() to service_role;
