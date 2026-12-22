-- Institute licences: one code opens Lifetime for a fixed number of students.
--
-- For Ray, in the SQL editor:
--   Sell a batch:        select create_licence('ABC Classes', 100);            -- returns the code
--   With a last day:     select create_licence('ABC Classes', 100, '2027-06-30');
--   Add seats:           update licences set seats = 150 where code = 'ABCD-EFGH-JK';
--   See seats in use:    select * from licence_usage();
--   Take access back:    select revoke_licence('ABCD-EFGH-JK');
-- expires_on is the last day a student can redeem the code. Students who redeemed keep Lifetime.

create table if not exists public.licences (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null check (char_length(name) between 1 and 120),
  seats int not null check (seats > 0),
  expires_on date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.licence_members (
  user_id uuid primary key references auth.users on delete cascade, -- one institute per student
  licence_id bigint not null references public.licences on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists licence_members_licence_idx on public.licence_members (licence_id);

-- The name of the institute that gave this account Lifetime, shown on the Account screen.
alter table public.profiles add column if not exists licence text not null default '';

-- No policies and no grants: only the functions below read or write these tables.
alter table public.licences enable row level security;
alter table public.licence_members enable row level security;
revoke all on public.licences, public.licence_members from anon, authenticated;

create or replace function public.redeem_code(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  lic public.licences;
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
  if exists (select 1 from public.licence_members where user_id = me and licence_id = lic.id) and lic.active then
    return jsonb_build_object('ok', true, 'name', lic.name);
  end if;
  if not lic.active or lic.expires_on < (now() at time zone 'Asia/Kolkata')::date then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  -- An account that already has Lifetime does not use up a seat.
  if exists (select 1 from public.profiles where id = me and plan = 'lifetime') then
    return jsonb_build_object('ok', true, 'name', lic.name);
  end if;
  if (select count(*) from public.licence_members where licence_id = lic.id) >= lic.seats then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  insert into public.licence_members (user_id, licence_id) values (me, lic.id)
    on conflict (user_id) do update set licence_id = excluded.licence_id, created_at = now();
  insert into public.profiles (id, plan, paid_at, licence) values (me, 'lifetime', now(), lic.name)
    on conflict (id) do update set plan = 'lifetime', paid_at = now(), licence = excluded.licence;
  return jsonb_build_object('ok', true, 'name', lic.name);
end $$;

create or replace function public.create_licence(p_name text, p_seats int, p_expires_on date default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no I, L, O, 0 or 1
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  c text := '';
begin
  for i in 0..9 loop
    -- Bytes 6 and 8 of a UUID are partly fixed, so take the last six bytes of each one.
    c := c || substr(letters, get_byte(bytes, (i / 5) * 16 + 10 + i % 5) % length(letters) + 1, 1);
  end loop;
  c := substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 2);
  insert into public.licences (code, name, seats, expires_on) values (c, p_name, p_seats, p_expires_on);
  return c;
end $$;

create or replace function public.revoke_licence(p_code text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  lic_id bigint;
  n int;
begin
  update public.licences set active = false where code = upper(p_code) returning id into lic_id;
  if lic_id is null then
    raise exception 'no licence with code %', p_code;
  end if;
  -- Students who also paid for themselves keep Lifetime.
  update public.profiles p set licence = '',
    plan = case when exists (select 1 from public.payments x where x.user_id = p.id and x.status = 'paid')
      then 'lifetime' else 'free' end
    where p.id in (select user_id from public.licence_members where licence_id = lic_id);
  get diagnostics n = row_count;
  delete from public.licence_members where licence_id = lic_id;
  return n;
end $$;

create or replace function public.licence_usage()
returns table (code text, name text, seats int, used bigint, expires_on date, active boolean)
language sql security definer set search_path = '' as $$
  select l.code, l.name, l.seats, count(m.user_id), l.expires_on, l.active
  from public.licences l left join public.licence_members m on m.licence_id = l.id
  group by l.id order by l.created_at desc;
$$;

-- Students may call redeem_code only. The rest is for the SQL editor.
revoke execute on function public.redeem_code(text) from public, anon;
grant execute on function public.redeem_code(text) to authenticated;
revoke execute on function public.create_licence(text, int, date), public.revoke_licence(text), public.licence_usage()
  from public, anon, authenticated;
