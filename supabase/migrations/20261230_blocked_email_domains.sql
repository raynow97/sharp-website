-- Stops new accounts that use a throwaway email service (Mailinator, YOPmail and so on).
-- The list is supabase/blocked-domains.txt. docs/SETUP.md says how to load and change it.
-- The check runs in the database, so the website and both phone apps obey it.
-- Accounts that exist already can still sign in.

create table if not exists public.blocked_email_domains (
  domain text primary key check (domain = lower(domain)),
  note text not null default '',
  added_at timestamptz not null default now()
);
-- No policy: the public API cannot read or change the list.
alter table public.blocked_email_domains enable row level security;
revoke all on public.blocked_email_domains from anon, authenticated;

create or replace function public.reject_blocked_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  d text := lower(split_part(new.email, '@', 2));
begin
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then
    return new;
  end if;
  -- Check the domain, then each parent: a.b.mailinator.com, b.mailinator.com, mailinator.com.
  while position('.' in d) > 0 loop
    if exists (select 1 from public.blocked_email_domains b where b.domain = d) then
      raise exception 'email_domain_not_allowed' using errcode = 'PT403';
    end if;
    d := substr(d, position('.' in d) + 1);
  end loop;
  return new;
end $$;
revoke execute on function public.reject_blocked_email() from public, anon, authenticated;

create or replace trigger reject_blocked_email before insert or update of email on auth.users
  for each row execute function public.reject_blocked_email();
