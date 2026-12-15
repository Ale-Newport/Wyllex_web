-- Wyllex website database (Neon, project wyllex-web, database wyllex).
-- Run as the owner role: psql "$OWNER_URL" -v ON_ERROR_STOP=1 -f db/migrations/0001_waitlist.sql
-- Ported from the original Supabase migration (202609290001_waitlist.sql): same table,
-- columns, defaults and checks, so restored rows keep their ids and timestamps.
-- The site writes through `waitlist_writer`, which can only insert; it cannot read,
-- update or delete subscribers. Its password is set by scripts/neon/create-writer.sh,
-- never stored in this repository.
begin;
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  university text,
  created_at timestamptz not null default now(),
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  constraint email_normalized check (email = lower(btrim(email))),
  constraint email_valid check (
    char_length(email) between 3 and 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and email !~ '[[:cntrl:]]'
  ),
  constraint university_length check (char_length(university) <= 160),
  constraint referrer_length check (char_length(referrer) <= 253),
  constraint source_length check (char_length(utm_source) <= 120),
  constraint medium_length check (char_length(utm_medium) <= 120),
  constraint campaign_length check (char_length(utm_campaign) <= 120)
);
comment on table public.waitlist is 'Early access signups. The website role may insert only. No public read access.';

do $$ begin
  if not exists (select from pg_roles where rolname = 'waitlist_writer') then
    create role waitlist_writer nologin noinherit;
  end if;
end $$;
-- Created with defaults: nosuperuser, nocreatedb, nocreaterole, noreplication, nobypassrls.
alter role waitlist_writer connection limit 20;
alter role waitlist_writer set statement_timeout = '5s';
alter role waitlist_writer set idle_in_transaction_session_timeout = '5s';

revoke all on schema public from public;
revoke all on all tables in schema public from public;
grant usage on schema public to waitlist_writer;
revoke all on table public.waitlist from waitlist_writer;
grant insert (email, university, referrer, utm_source, utm_medium, utm_campaign)
  on public.waitlist to waitlist_writer;

-- Defence in depth: even with a wider grant by mistake, the writer could only insert.
alter table public.waitlist enable row level security;
drop policy if exists waitlist_writer_insert on public.waitlist;
create policy waitlist_writer_insert on public.waitlist for insert to waitlist_writer with check (true);
commit;
