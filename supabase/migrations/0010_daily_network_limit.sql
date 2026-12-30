-- Raises the daily limit for one network and merchant from 40 to 150 orders: many buyers share one mobile
-- network address. The checkout wrapper is otherwise the same as in 0009. No data is changed. Safe to run again.
create or replace function public.place_cod_order(
  p_slug text, p_name text, p_phone text, p_city text, p_address text, p_quantity integer, p_note text,
  p_request uuid, p_token text, p_trap text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_ip text := coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', '');
  v_hash text := '';
  v_bucket text;
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_owner uuid;
  result jsonb;
begin
  -- One checkout at a time per merchant, on every server: the counts below are then exact.
  select owner_id into v_owner from public.landing_pages where slug = p_slug and status = 'published';
  if v_owner is not null then perform pg_advisory_xact_lock(hashtext('checkout:' || v_owner::text)); end if;

  if v_ip <> '' then
    select encode(sha256(convert_to(secret || v_ip, 'UTF8')), 'hex') into v_hash from public.checkout_secret;
    v_bucket := v_hash || ':' || left(coalesce(p_slug, ''), 80);
    -- Generous: many buyers share one mobile network address.
    if (select coalesce(sum(n), 0) from public.checkout_failures
        where bucket = v_bucket and minute > now() - interval '1 hour') >= 30
    then return jsonb_build_object('error', 'too_many_attempts'); end if;
  end if;

  begin
    -- Counted per merchant, so one shop being abused never blocks another shop's buyers.
    if v_hash <> '' and not exists (select 1 from public.orders where id = p_request)
       and (select count(*) from public.orders
            where owner_id = v_owner and ip_hash = v_hash and created_at > now() - interval '1 day') >= 150
    then raise exception 'too_many_orders'; end if;
    result := public.place_cod_order_core(p_slug, p_name, p_phone, p_city, p_address, p_quantity, p_note,
                                          p_request, p_token, p_trap);
  exception when raise_exception then
    -- The inner changes are undone by now; only the count below is kept.
    if v_hash <> '' and sqlerrm not in ('too_fast', 'page_unavailable') then
      insert into public.checkout_failures (bucket) values (v_bucket)
      on conflict (bucket, minute) do update set n = public.checkout_failures.n + 1;
      delete from public.checkout_failures where minute < now() - interval '2 days';
    end if;
    return jsonb_build_object('error', sqlerrm);
  end;

  -- The scrambled network address is only needed for the limits above, so it is not kept.
  update public.orders set ip_hash = ''
  where owner_id = v_owner and ip_hash <> '' and created_at < now() - interval '2 days';

  -- A number counting up or down is accepted and marked: some real numbers look odd.
  if char_length(digits) >= 8 and (position(right(digits, 7) in '01234567890123456') > 0
       or position(right(digits, 7) in '98765432109876543') > 0) then
    update public.orders set flags = flags || 'odd_phone'::text
    where id = p_request and not ('odd_phone' = any (flags));
  end if;
  return result;
end $$;
