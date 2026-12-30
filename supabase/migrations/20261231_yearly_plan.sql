-- The paid plan is Sharp Pro: one year of access from one payment or one institute code. It never renews by
-- itself. This file replaces Lifetime. Run it once, after 20261222_licences.sql.
--
-- profiles.plan is 'free' or 'pro'. profiles.plan_until is the moment Pro ends. Pro with no plan_until never
-- ends: use that only for the store review account. When a year ends nothing changes in the database: the app
-- compares plan_until with the time now.
--
-- For Ray, in the SQL editor:
--   Sell a batch:        select create_licence('ABC Classes', 100, '2027-06-30');   -- returns the code
--   See seats in use:    select * from licence_usage();
--   Take access back:    select revoke_licence('ABCD-EFGH-JK');
--   After a refund:      select refund_payment('order_xxx');                        -- order id from Razorpay
-- The date is the last day a student can use the code. Each student gets one year from the day they use it.

alter table public.profiles add column if not exists plan_until timestamptz;
alter table public.profiles drop constraint if exists profiles_plan_check;
update public.profiles set plan = 'pro' where plan = 'lifetime';
alter table public.profiles add constraint profiles_plan_check check (plan in ('free', 'pro'));

-- The part of the account's time that each payment or code gave, so that it can be taken back.
alter table public.payments add column if not exists starts_at timestamptz, add column if not exists ends_at timestamptz;
alter table public.licence_members
  add column if not exists starts_at timestamptz not null default now(),
  add column if not exists ends_at timestamptz not null default now();
-- A student can use a new code each year, and the seat on the old code stays used.
alter table public.licence_members drop constraint licence_members_pkey;
alter table public.licence_members add primary key (user_id, licence_id);

/* Adds one year. Time that is left is kept: the new year starts when the old one ends. */
create or replace function public.add_year(p_user uuid, p_licence text, out starts_at timestamptz, out ends_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
begin
  insert into public.profiles (id) values (p_user) on conflict do nothing;
  select * into p from public.profiles where id = p_user for update;
  starts_at := now();
  if p.plan = 'pro' and p.plan_until > now() then
    starts_at := p.plan_until;
  end if;
  ends_at := starts_at + interval '1 year';
  update public.profiles set plan = 'pro', paid_at = now(), licence = p_licence,
    plan_until = case when p.plan = 'pro' and p.plan_until is null then null else ends_at end
    where id = p_user;
end $$;

/* Takes back the part of a year that is not used yet. */
create or replace function public.take_back(p_user uuid, p_from timestamptz, p_to timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set licence = '',
    plan_until = plan_until - greatest(p_to - greatest(p_from, now()), interval '0')
    where id = p_user and plan = 'pro' and plan_until is not null;
  update public.profiles set plan = 'free', plan_until = null
    where id = p_user and plan = 'pro' and plan_until <= now();
end $$;

/* Called by the pay function when Razorpay confirms an order. A second call for the same order adds nothing. */
create or replace function public.record_payment(p_order text, p_payment text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  buyer uuid;
  y record;
begin
  update public.payments set status = 'paid', payment_id = p_payment
    where order_id = p_order and status = 'created' returning user_id into buyer;
  if buyer is not null then
    select * into y from public.add_year(buyer, '');
    update public.payments set starts_at = y.starts_at, ends_at = y.ends_at where order_id = p_order;
  end if;
  return (select f.plan_until from public.profiles f join public.payments x on x.user_id = f.id
    where x.order_id = p_order);
end $$;

create or replace function public.refund_payment(p_order text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  x public.payments;
begin
  update public.payments set status = 'refunded' where order_id = p_order and status = 'paid' returning * into x;
  if x.id is null then
    raise exception 'no paid order %', p_order;
  end if;
  perform public.take_back(x.user_id, x.starts_at, x.ends_at);
end $$;

create or replace function public.redeem_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  lic public.licences;
  mine public.profiles;
  y record;
  plain text := upper(regexp_replace(coalesce(p_code, ''), '[^a-zA-Z0-9]', '', 'g'));
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  -- The row lock makes students who press the button at the same time wait for each other,
  -- so a code can never pass its seat count.
  select * into lic from public.licences where replace(code, '-', '') = plain for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'unknown');
  end if;
  select * into mine from public.profiles where id = me;
  if exists (select 1 from public.licence_members where user_id = me and licence_id = lic.id) then
    if mine.plan = 'pro' and (mine.plan_until is null or mine.plan_until > now()) then
      return jsonb_build_object('ok', true, 'name', lic.name, 'until', mine.plan_until);
    end if;
    return jsonb_build_object('ok', false, 'reason', 'used');
  end if;
  if not lic.active or lic.expires_on < (now() at time zone 'Asia/Kolkata')::date then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  -- An account that never ends does not use up a seat.
  if mine.plan = 'pro' and mine.plan_until is null then
    return jsonb_build_object('ok', true, 'name', lic.name, 'until', null);
  end if;
  if (select count(*) from public.licence_members where licence_id = lic.id) >= lic.seats then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  select * into y from public.add_year(me, lic.name);
  insert into public.licence_members (user_id, licence_id, starts_at, ends_at)
    values (me, lic.id, y.starts_at, y.ends_at);
  return jsonb_build_object('ok', true, 'name', lic.name, 'until', y.ends_at);
end $$;

create or replace function public.revoke_licence(p_code text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  lic_id bigint;
  m record;
  n int := 0;
begin
  update public.licences set active = false where code = upper(p_code) returning id into lic_id;
  if lic_id is null then
    raise exception 'no licence with code %', p_code;
  end if;
  for m in delete from public.licence_members where licence_id = lic_id returning * loop
    perform public.take_back(m.user_id, m.starts_at, m.ends_at);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Students may call redeem_code only. The pay function (service role) may call record_payment.
revoke execute on function public.add_year(uuid, text), public.take_back(uuid, timestamptz, timestamptz),
  public.record_payment(text, text), public.refund_payment(text) from public, anon, authenticated;
grant execute on function public.record_payment(text, text) to service_role;
