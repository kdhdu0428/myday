begin;

drop policy shared_tasks_test_crud on public.shared_tasks;

create policy shared_tasks_read on public.shared_tasks
  for select to anon, authenticated using (true);

create policy shared_tasks_insert_authenticated on public.shared_tasks
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy shared_tasks_update_authenticated on public.shared_tasks
  for update to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

create policy shared_tasks_update_requires_login on public.shared_tasks
  as restrictive for update to public
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

create policy shared_tasks_delete_authenticated on public.shared_tasks
  for delete to authenticated using ((select auth.uid()) is not null and is_deleted);

create or replace function public.check_shared_task_group()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  group_admin_id uuid;
begin
  if tg_op = 'INSERT' then
    if account_id is not null then
      new.user_id := account_id;
    end if;
  else
    if new.user_id is distinct from old.user_id or new.id is distinct from old.id then
      raise exception 'Shared task identity cannot be changed' using errcode = '42501';
    end if;

    if new.group_id is not distinct from old.group_id then
      return new;
    end if;

    -- Allow the foreign key to clear the association when its group is deleted.
    if new.group_id is null and pg_trigger_depth() > 1 and not exists (
      select 1 from public.groups where id = old.group_id
    ) then
      return new;
    end if;

    if account_id is null or old.user_id is distinct from account_id or old.is_deleted or new.is_deleted then
      raise exception 'Shared task group change requires an active task owned by the caller'
        using errcode = '42501';
    end if;
  end if;

  if new.group_id is null then
    return new;
  end if;

  select g.admin_id into group_admin_id
  from public.groups g
  where g.id = new.group_id
  for share;

  if not found or account_id is null then
    raise exception 'Target group membership required' using errcode = '42501';
  end if;

  if group_admin_id is distinct from account_id then
    perform 1 from public.group_members m
    where m.group_id = new.group_id and m.user_id = account_id
    for share;
    if not found then
      raise exception 'Target group membership required' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.check_shared_task_group() from public, anon, authenticated;

drop trigger if exists check_shared_task_group on public.shared_tasks;
create trigger check_shared_task_group
  before insert or update of id, user_id, group_id on public.shared_tasks
  for each row execute function public.check_shared_task_group();

notify pgrst, 'reload schema';
commit;
