begin;

alter table public.shared_tasks enable row level security;

create policy shared_tasks_require_group_membership on public.shared_tasks
  as restrictive for all to authenticated
  using (group_id is null or public.can_access_important_shared_task_group(group_id))
  with check (group_id is null or public.can_access_important_shared_task_group(group_id));

create policy shared_tasks_hide_groups_from_anon on public.shared_tasks
  as restrictive for select to anon
  using (group_id is null);

-- The task lookup also applies shared_tasks RLS, including group membership.
-- Keep the caller's setting editable while a task is in the trash.
alter policy shared_task_importance_insert_own on public.shared_task_importance
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.shared_tasks task
      where task.id = shared_task_importance.task_id
    )
  );

create or replace function public.shared_task_group_name(task public.shared_tasks)
returns text
language sql stable security definer
set search_path = ''
as $$
  select g.title
  from public.shared_tasks st
  join public.groups g on g.id = st.group_id
  where st.id = ($1).id
    and public.can_access_important_shared_task_group(st.group_id);
$$;

revoke all on function public.shared_task_group_name(public.shared_tasks) from public, anon, authenticated;
grant execute on function public.shared_task_group_name(public.shared_tasks) to authenticated;

notify pgrst, 'reload schema';
commit;
