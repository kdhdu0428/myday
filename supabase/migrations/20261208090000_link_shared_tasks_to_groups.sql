begin;

alter table public.shared_tasks
  add column group_id uuid references public.groups (id) on delete set null;

create index shared_tasks_group_id_idx on public.shared_tasks (group_id)
  where group_id is not null;

create function public.shared_task_group_name(task public.shared_tasks)
returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(g.title), ''), '제목 없음')
  from public.groups g
  where g.id = ($1).group_id and (select auth.uid()) is not null;
$$;

revoke all on function public.shared_task_group_name(public.shared_tasks) from public, anon;
grant execute on function public.shared_task_group_name(public.shared_tasks) to authenticated;

create function public.check_shared_task_group()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.group_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.group_id is not distinct from old.group_id then
    return new;
  end if;

  if not exists (
    select 1
    from public.groups g
    where g.id = new.group_id and (
      g.admin_id = (select auth.uid()) or exists (
        select 1 from public.group_members m
        where m.group_id = g.id and m.user_id = (select auth.uid())
      )
    )
  ) then
    raise exception 'Group membership required' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.check_shared_task_group() from public, anon, authenticated;

create trigger check_shared_task_group
  before insert or update of group_id on public.shared_tasks
  for each row execute function public.check_shared_task_group();

notify pgrst, 'reload schema';
commit;
