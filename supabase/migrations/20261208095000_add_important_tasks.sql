begin;

alter table public.todos add column if not exists is_important boolean not null default false;
alter table public.shared_tasks add column if not exists is_important boolean not null default false;

create function public.can_access_important_shared_task_group(target_group_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.groups g
    where g.id = target_group_id and (
      g.admin_id = (select auth.uid()) or exists (
        select 1 from public.group_members m
        where m.group_id = g.id and m.user_id = (select auth.uid())
      )
    )
  );
$$;

revoke all on function public.can_access_important_shared_task_group(uuid) from public, anon, authenticated;
grant execute on function public.can_access_important_shared_task_group(uuid) to authenticated;

create policy shared_tasks_important_visible_to_members on public.shared_tasks
  as restrictive for select to authenticated
  using (not is_important or public.can_access_important_shared_task_group(group_id));

create policy shared_tasks_important_hidden_from_anon on public.shared_tasks
  as restrictive for select to anon using (not is_important);

create function public.check_shared_task_importance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not new.is_important then
      return new;
    end if;
  elsif new.is_important is not distinct from old.is_important then
    return new;
  elsif not public.can_access_important_shared_task_group(old.group_id) then
    raise exception 'Shared task group membership required' using errcode = '42501';
  end if;

  if not public.can_access_important_shared_task_group(new.group_id) then
    raise exception 'Shared task group membership required' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.check_shared_task_importance() from public, anon, authenticated;
create trigger check_shared_task_importance
  before insert or update of is_important on public.shared_tasks
  for each row execute function public.check_shared_task_importance();

notify pgrst, 'reload schema';
commit;
