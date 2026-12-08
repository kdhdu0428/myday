begin;

create or replace function public.shared_task_group_name(task public.shared_tasks)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  -- shared_tasks_read permits authenticated users to read every shared task.
  -- Use the stored association, never a group ID supplied in the argument.
  select g.title
  from public.shared_tasks st
  join public.groups g on g.id = st.group_id
  where st.id = ($1).id
    and (select auth.uid()) is not null;
$$;

revoke all on function public.shared_task_group_name(public.shared_tasks) from public, anon, authenticated;
grant execute on function public.shared_task_group_name(public.shared_tasks) to authenticated;

notify pgrst, 'reload schema';
commit;
