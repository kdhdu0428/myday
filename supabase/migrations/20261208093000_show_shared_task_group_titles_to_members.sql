begin;

create or replace function public.shared_task_group_name(task public.shared_tasks)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(g.title, '제목 없음')
  from public.groups g
  where g.id = ($1).group_id
    and (select auth.uid()) is not null
    and (
      g.admin_id = (select auth.uid())
      or exists (
        select 1 from public.group_members m
        where m.group_id = g.id and m.user_id = (select auth.uid())
      )
    );
$$;

revoke all on function public.shared_task_group_name(public.shared_tasks) from public, anon, authenticated;
grant execute on function public.shared_task_group_name(public.shared_tasks) to authenticated;

notify pgrst, 'reload schema';
commit;
