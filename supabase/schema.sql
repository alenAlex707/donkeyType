-- Run this once in the Supabase SQL editor.

create table public.profiles (
  -- Deleting the account deletes this row with it.
  id uuid primary key references auth.users on delete cascade,
  driver_name text not null check (char_length(driver_name) between 1 and 20)
);

-- The key in the web page is public, so these rules are what keep players to their own row.
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

create policy "Players read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Players create their own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Players change their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Players can't touch auth.users directly, so this runs with the owner's rights. It takes
-- no arguments, which leaves no way to name somebody else's account.
create function public.delete_own_account() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()); $$;
revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
