-- Sharp database. Run once in the Supabase SQL editor (or via the Supabase connector).
-- Every table is private to its owner by row level security.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  social text not null default '' check (char_length(social) <= 200),
  settings jsonb not null default '{}'::jsonb,
  plan text not null default 'free' check (plan in ('free','lifetime')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.progress (
  user_id uuid not null references auth.users on delete cascade,
  item_id text not null check (char_length(item_id) <= 80),
  pos int not null default 0,
  total int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.days (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  secs int not null default 0,
  words int not null default 0,
  cards int not null default 0,
  primary key (user_id, day)
);

create table if not exists public.cards (
  user_id uuid not null references auth.users on delete cascade,
  id text not null check (char_length(id) <= 40),
  deck text not null check (char_length(deck) <= 80),
  src text not null default '',
  q text not null check (char_length(q) <= 400),
  a text not null check (char_length(a) <= 200),
  due date not null default current_date,
  ivl int not null default 0,
  reps int not null default 0,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Payments are written only by the server function (service role). Users can read their own.
create table if not exists public.payments (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  order_id text not null unique,
  payment_id text unique,
  amount int not null,
  status text not null default 'created',
  created_at timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.days enable row level security;
alter table public.cards enable row level security;
alter table public.payments enable row level security;

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select using ((select auth.uid()) = id);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- Users may change only these columns. plan and paid_at are set by the pay function.
revoke update on public.profiles from authenticated, anon;
grant update (name, social, settings) on public.profiles to authenticated;

do $$ declare t text; begin
  foreach t in array array['progress','days','cards'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
drop policy if exists "own payments read" on public.payments;
create policy "own payments read" on public.payments for select using ((select auth.uid()) = user_id);

-- Make a profile row for each new user.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
-- Only the trigger may run it, not the public API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
