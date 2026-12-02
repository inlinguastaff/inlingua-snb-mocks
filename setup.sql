-- SNB RN Mock Exams: database setup for Supabase.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste all of this > Run.
-- Safe to run again: it only creates what is missing and refreshes the rules.

-- 1. Who is an administrator (by account id, not email, because emails are not verified).
-- Nobody can read this table from the website. Add the admin with make-admin.sql after signing up.
create table if not exists public.admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2. One profile per signed-up person. access = mock numbers unlocked for them.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text,
  country text,
  access int[] not null default '{}',
  all_access boolean not null default false,
  note text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Create the profile automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, country)
  values (new.id, new.email,
          left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
          left(coalesce(new.raw_user_meta_data ->> 'country', ''), 60))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. The locked mocks (Mock 1 is free and lives on the public website instead).
create table if not exists public.mocks (
  id int primary key,
  title text not null,
  questions jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.mocks enable row level security;

-- 4. Saved results of signed-in users.
create table if not exists public.attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  mock int not null,
  correct int not null check (correct between 0 and 200),
  total int not null check (total between 1 and 200),
  percent int not null check (percent between 0 and 100),
  minutes int,
  study boolean not null default false,
  answers jsonb,
  created_at timestamptz not null default now()
);
alter table public.attempts enable row level security;
create index if not exists attempts_user_idx on public.attempts (user_id, mock);

-- 5. Helper: may the current user open this mock?
create or replace function public.can_open(m int) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and (p.all_access or m = any (p.access)));
$$;

-- The list of mocks everyone may see (titles and lock state only, never questions).
create or replace function public.mock_catalog()
returns table (id int, title text, questions int, unlocked boolean)
language sql stable security definer set search_path = public as $$
  select m.id, m.title, jsonb_array_length(m.questions), public.can_open(m.id)
  from public.mocks m order by m.id;
$$;

-- 6. Access rules (row level security).
drop policy if exists "own profile or admin" on public.profiles;
create policy "own profile or admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "admin edits profiles" on public.profiles;
create policy "admin edits profiles" on public.profiles for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes profiles" on public.profiles;
create policy "admin deletes profiles" on public.profiles for delete using (public.is_admin());

drop policy if exists "unlocked mocks" on public.mocks;
create policy "unlocked mocks" on public.mocks for select using (public.can_open(id));
drop policy if exists "admin writes mocks" on public.mocks;
create policy "admin writes mocks" on public.mocks for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "save own attempt" on public.attempts;
create policy "save own attempt" on public.attempts for insert with check (user_id = auth.uid());
drop policy if exists "own attempts or admin" on public.attempts;
create policy "own attempts or admin" on public.attempts for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admin deletes attempts" on public.attempts;
create policy "admin deletes attempts" on public.attempts for delete using (public.is_admin());

-- Ordinary users can never change their own access: profiles have no user update policy,
-- and these columns are also locked at the privilege level.
revoke update on public.profiles from anon, authenticated;
grant update (access, all_access, note, full_name, country) on public.profiles to authenticated;

grant execute on function public.mock_catalog() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.can_open(int) to anon, authenticated;
