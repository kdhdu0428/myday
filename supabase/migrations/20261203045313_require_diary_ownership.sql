alter table public.diaries
  add column user_id uuid references auth.users(id) on delete set null;

alter table public.diaries
  alter column user_id set default auth.uid();

drop policy diaries_public_crud_for_testing on public.diaries;
revoke select, insert, update, delete on table public.diaries from anon, public;

create policy diaries_owner_access on public.diaries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
