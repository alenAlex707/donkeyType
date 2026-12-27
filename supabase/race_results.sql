-- Run this once in the Supabase SQL editor, after schema.sql.

create table public.race_results (
  -- Deleting the account deletes its results with it.
  user_id uuid not null references auth.users on delete cascade,
  race_id uuid not null,
  passage_id text not null,
  finish_ms integer not null,
  net_wpm real not null,
  accuracy real not null,
  place smallint not null,
  drivers smallint not null,
  raced_at timestamptz not null default now(),
  -- One result per account and race, so a repeated save or a second tab can't add another.
  primary key (user_id, race_id)
);

-- Players may only look, and only at their own rows. If they could write, they could make up results.
alter table public.race_results enable row level security;
revoke all on public.race_results from anon, authenticated;
grant select on public.race_results to authenticated;
create policy "Players read their own results" on public.race_results
  for select to authenticated using ((select auth.uid()) = user_id);

-- The race server's secret key acts as this role. Skipping duplicates needs select as well.
grant select, insert on public.race_results to service_role;
