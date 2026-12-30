-- COD storefront: published landing pages, public checkout and customers.
-- Additive and safe to run again.

create unique index if not exists products_id_owner_key on public.products (id, owner_id);

create table if not exists public.landing_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null,
  store_id uuid,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 80),
  title text not null check (char_length(title) between 1 and 120),
  headline text not null default '' check (char_length(headline) <= 200),
  description text not null default '' check (char_length(description) <= 4000),
  price numeric(12,2) not null check (price > 0),
  compare_at_price numeric(12,2) check (compare_at_price is null or compare_at_price > price),
  currency text not null check (char_length(currency) = 3),
  benefits text[] not null default '{}',
  faq jsonb not null default '[]',
  guarantee text not null default '' check (char_length(guarantee) <= 600),
  delivery_note text not null default '' check (char_length(delivery_note) <= 300),
  sections text[] not null default '{gallery,benefits,description,faq,guarantee}',
  language text not null default 'fr' check (language in ('fr', 'en')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (product_id, owner_id) references public.products (id, owner_id) on delete cascade,
  foreign key (store_id, owner_id) references public.stores (id, owner_id) on delete set null (store_id)
);
create index if not exists landing_pages_owner_idx on public.landing_pages (owner_id, updated_at desc);
create index if not exists landing_pages_product_idx on public.landing_pages (product_id);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  phone text not null check (char_length(phone) <= 200),
  phone_key text not null check (char_length(phone_key) >= 6),
  city text not null default '' check (char_length(city) <= 80),
  address text not null default '' check (char_length(address) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, phone_key),
  unique (id, owner_id)
);

alter table public.orders add column if not exists customer_id uuid;
alter table public.orders add column if not exists page_id uuid;
alter table public.orders add column if not exists product_name text not null default '';
alter table public.orders add column if not exists city text not null default '' check (char_length(city) <= 80);
alter table public.orders add column if not exists address text not null default '' check (char_length(address) <= 300);
alter table public.orders add column if not exists note text not null default '' check (char_length(note) <= 500);
alter table public.orders add column if not exists source text not null default 'manual' check (source in ('manual', 'checkout'));

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled', 'refunded'));
alter table public.orders drop constraint if exists orders_customer_fk;
alter table public.orders add constraint orders_customer_fk
  foreign key (customer_id, owner_id) references public.customers (id, owner_id) on delete set null (customer_id);
alter table public.orders drop constraint if exists orders_page_fk;
alter table public.orders add constraint orders_page_fk
  foreign key (page_id, owner_id) references public.landing_pages (id, owner_id) on delete set null (page_id);
create index if not exists orders_customer_idx on public.orders (customer_id);
create index if not exists orders_page_idx on public.orders (page_id, created_at desc);

alter table public.landing_pages enable row level security;
alter table public.customers enable row level security;
drop policy if exists "landing_pages_own" on public.landing_pages;
create policy "landing_pages_own" on public.landing_pages for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "customers_own" on public.customers;
create policy "customers_own" on public.customers for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop trigger if exists landing_pages_touch on public.landing_pages;
create trigger landing_pages_touch before update on public.landing_pages for each row execute function public.touch_updated_at();
drop trigger if exists customers_touch on public.customers;
create trigger customers_touch before update on public.customers for each row execute function public.touch_updated_at();

-- Every order with a phone number belongs to a customer. Details already on file are kept,
-- so an anonymous checkout cannot rewrite them; the order itself records what was typed.
create or replace function public.link_order_customer() returns trigger
language plpgsql set search_path = public as $$
declare digits text := regexp_replace(new.customer_contact, '[^0-9]', '', 'g');
begin
  if new.customer_contact like '%@%' or char_length(digits) < 6 then
    new.customer_id := null;
    return new;
  end if;
  insert into public.customers as c (owner_id, name, phone, phone_key, city, address)
  values (new.owner_id, new.customer_name, new.customer_contact, digits, new.city, new.address)
  on conflict (owner_id, phone_key) do update
    set city = case when c.city = '' then excluded.city else c.city end,
        address = case when c.address = '' then excluded.address else c.address end
  returning id into new.customer_id;
  return new;
end $$;
drop trigger if exists orders_link_customer on public.orders;
create trigger orders_link_customer before insert or update of customer_contact on public.orders
for each row execute function public.link_order_customer();

-- What a visitor may know about a published page. Nothing identifies the owner.
create or replace function public.public_page(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'slug', l.slug, 'title', l.title, 'headline', l.headline, 'description', l.description,
    'price', l.price, 'compareAtPrice', l.compare_at_price, 'currency', l.currency,
    'benefits', l.benefits, 'faq', l.faq, 'guarantee', l.guarantee, 'deliveryNote', l.delivery_note,
    'sections', l.sections, 'language', l.language, 'productName', p.name,
    'storeName', coalesce(s.name, ''),
    'images', coalesce((select jsonb_agg(i.value->>'path' order by i.ordinality)
                        from jsonb_array_elements(p.images) with ordinality i
                        where starts_with(i.value->>'path', l.owner_id::text || '/')), '[]'::jsonb))
  from public.landing_pages l
  join public.products p on p.id = l.product_id
  left join public.stores s on s.id = l.store_id
  where l.slug = p_slug and l.status = 'published' and p.status <> 'archived';
$$;

create or replace function public.is_published_image(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.landing_pages l join public.products p on p.id = l.product_id
    where l.status = 'published' and p.status <> 'archived'
      and starts_with(p_path, l.owner_id::text || '/')
      and p.images @> jsonb_build_array(jsonb_build_object('path', p_path)));
$$;

drop policy if exists "product_images_select_published" on storage.objects;
create policy "product_images_select_published" on storage.objects for select
  using (bucket_id = 'product-images' and public.is_published_image(name));

-- The only way a visitor can write anything. The price always comes from the page.
create or replace function public.place_cod_order(
  p_slug text, p_name text, p_phone text, p_city text, p_address text, p_quantity integer, p_note text, p_request uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  page public.landing_pages;
  product text;
  placed public.orders;
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_name text := btrim(coalesce(p_name, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_address text := btrim(coalesce(p_address, ''));
begin
  select l.* into page from public.landing_pages l join public.products p on p.id = l.product_id
  where l.slug = p_slug and l.status = 'published' and p.status <> 'archived';
  if not found then raise exception 'page_unavailable'; end if;
  if char_length(v_name) not between 2 and 120 then raise exception 'invalid_name'; end if;
  if coalesce(p_phone, '') !~ '^[0-9+() .-]{6,30}$' or char_length(digits) not between 6 and 15 then raise exception 'invalid_phone'; end if;
  if char_length(v_city) not between 2 and 80 then raise exception 'invalid_city'; end if;
  if char_length(v_address) not between 3 and 300 then raise exception 'invalid_address'; end if;
  if p_quantity is null or p_quantity not between 1 and 10 then raise exception 'invalid_quantity'; end if;
  if char_length(coalesce(p_note, '')) > 500 then raise exception 'invalid_note'; end if;

  -- One checkout at a time per page, so the limits below cannot be raced.
  perform pg_advisory_xact_lock(hashtext(page.id::text));
  select * into placed from public.orders where id = p_request and page_id = page.id;
  if not found then
    if (select count(*) from public.orders where page_id = page.id and created_at > now() - interval '1 hour'
          and regexp_replace(customer_contact, '[^0-9]', '', 'g') = digits) >= 3
       or (select count(*) from public.orders where page_id = page.id and created_at > now() - interval '1 hour') >= 100
    then raise exception 'too_many_orders'; end if;

    select name into product from public.products where id = page.product_id;
    insert into public.orders (id, owner_id, store_id, page_id, product_name, reference, customer_name, customer_contact,
                               city, address, note, items, total, currency, source)
    values (p_request, page.owner_id, page.store_id, page.id, product, 'SF-' || upper(substr(md5(p_request::text), 1, 8)),
            v_name, btrim(p_phone), v_city, v_address, btrim(coalesce(p_note, '')), p_quantity, page.price * p_quantity,
            page.currency, 'checkout')
    returning * into placed;
  end if;
  return jsonb_build_object('reference', placed.reference, 'total', placed.total, 'currency', placed.currency);
end $$;

revoke all on function public.public_page(text), public.is_published_image(text),
  public.place_cod_order(text, text, text, text, text, integer, text, uuid) from public;
grant execute on function public.public_page(text), public.is_published_image(text),
  public.place_cod_order(text, text, text, text, text, integer, text, uuid) to anon, authenticated;
