-- CRM: what a merchant knows about a customer, and a dated history of contacts.
-- Additive and safe to run again. (0012 is the storefront migration.)

alter table public.customers add column if not exists email text not null default '' check (char_length(email) <= 200);
alter table public.customers add column if not exists tags text[] not null default '{}'
  check (cardinality(tags) <= 12 and char_length(array_to_string(tags, '')) <= 360);
alter table public.customers add column if not exists follow_up_on date;
alter table public.customers add column if not exists follow_up_note text not null default '' check (char_length(follow_up_note) <= 200);

-- A customer is found by the digits of the phone number, for typed and imported customers exactly as for orders.
create or replace function public.set_customer_phone_key() returns trigger
language plpgsql set search_path = public as $$
begin
  new.phone_key := regexp_replace(new.phone, '[^0-9]', '', 'g');
  return new;
end $$;
drop trigger if exists customers_phone_key on public.customers;
create trigger customers_phone_key before insert or update of phone, phone_key on public.customers
for each row execute function public.set_customer_phone_key();

create table if not exists public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id uuid not null,
  kind text not null default 'note' check (kind in ('note', 'call', 'message', 'follow_up')),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  -- The pair keeps one merchant from writing on another merchant's customer.
  foreign key (customer_id, owner_id) references public.customers (id, owner_id) on delete cascade
);
create index if not exists customer_notes_customer_idx on public.customer_notes (customer_id, created_at desc);

alter table public.customer_notes enable row level security;
drop policy if exists "customer_notes_own" on public.customer_notes;
create policy "customer_notes_own" on public.customer_notes for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
