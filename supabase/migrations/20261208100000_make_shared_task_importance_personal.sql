begin;

drop policy if exists shared_tasks_important_visible_to_members on public.shared_tasks;
drop policy if exists shared_tasks_important_hidden_from_anon on public.shared_tasks;
drop trigger if exists check_shared_task_importance on public.shared_tasks;

create table public.shared_task_importance (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.shared_tasks(id) on delete cascade,
  primary key (user_id, task_id)
);

create index shared_task_importance_task_id_idx on public.shared_task_importance(task_id);

alter table public.shared_task_importance enable row level security;
revoke all on public.shared_task_importance from public, anon, authenticated;
grant select, insert, delete on public.shared_task_importance to authenticated;

create policy shared_task_importance_read_own on public.shared_task_importance
  for select to authenticated using (user_id = (select auth.uid()));

create policy shared_task_importance_insert_own on public.shared_task_importance
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.shared_tasks task
      where task.id = shared_task_importance.task_id and not task.is_deleted
    )
  );

create policy shared_task_importance_delete_own on public.shared_task_importance
  for delete to authenticated using (user_id = (select auth.uid()));

create function public.create_important_shared_task(task_fields jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  fields public.shared_tasks := pg_catalog.jsonb_populate_record(null::public.shared_tasks, task_fields);
  new_task_id uuid;
begin
  insert into public.shared_tasks (category, group_id, title, date, content, notes, status)
  values (fields.category, fields.group_id, fields.title, fields.date, fields.content, fields.notes, fields.status)
  returning id into new_task_id;

  insert into public.shared_task_importance (user_id, task_id)
  values (auth.uid(), new_task_id);

  return new_task_id;
end;
$$;

revoke all on function public.create_important_shared_task(jsonb) from public, anon, authenticated;
grant execute on function public.create_important_shared_task(jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
