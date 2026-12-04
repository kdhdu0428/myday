alter table public.todos enable row level security;
alter table public.diaries enable row level security;
alter table public.todos alter column user_id set default auth.uid();

drop policy if exists diaries_public_crud on public.diaries;
drop policy if exists diaries_owner_access on public.diaries;

revoke all privileges on table public.todos, public.diaries from public, anon, authenticated;
grant select, insert, update, delete on table public.todos, public.diaries to authenticated;

create policy todos_owner_select on public.todos
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy todos_owner_insert on public.todos
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy todos_owner_update on public.todos
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy todos_owner_delete on public.todos
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy diaries_owner_select on public.diaries
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy diaries_owner_insert on public.diaries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy diaries_owner_update on public.diaries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy diaries_owner_delete on public.diaries
  for delete to authenticated
  using ((select auth.uid()) = user_id);
