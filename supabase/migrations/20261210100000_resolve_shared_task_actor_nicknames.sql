begin;

-- user_id is the existing creator UID. Keep historical actor IDs and dates intact.
create or replace function public.shared_tasks_set_deletion_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if actor_id is null then
      raise exception 'Authentication required' using errcode = '42501';
    end if;
    new.user_id := actor_id;
    new.created_at := statement_timestamp();
    new.is_deleted := false;
    new.deleted_by := null;
    new.deleted_at := null;
    return new;
  end if;

  new.created_at := old.created_at;

  if new.is_deleted and not old.is_deleted then
    if actor_id is null then
      raise exception 'Authentication required' using errcode = '42501';
    end if;
    new.deleted_by := actor_id;
    new.deleted_at := statement_timestamp();
  elsif new.is_deleted then
    new.deleted_by := old.deleted_by;
    new.deleted_at := old.deleted_at;
  else
    new.deleted_by := null;
    new.deleted_at := null;
  end if;
  return new;
end;
$$;

create or replace trigger shared_tasks_set_deletion_metadata
  before insert or update on public.shared_tasks
  for each row execute function public.shared_tasks_set_deletion_metadata();

-- Existing permissive policies still determine which operations are allowed.
alter table public.shared_tasks enable row level security;

drop policy if exists shared_tasks_require_group_membership on public.shared_tasks;
create policy shared_tasks_require_group_membership on public.shared_tasks
  as restrictive for all to authenticated
  using (
    (group_id is null and user_id = (select auth.uid()))
    or public.can_access_important_shared_task_group(group_id)
  )
  with check (
    (group_id is null and user_id = (select auth.uid()))
    or public.can_access_important_shared_task_group(group_id)
  );

drop policy if exists shared_tasks_hide_groups_from_anon on public.shared_tasks;
create policy shared_tasks_hide_groups_from_anon on public.shared_tasks
  as restrictive for all to anon using (false) with check (false);

create or replace function public.shared_task_actor_nicknames(task public.shared_tasks)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'creator_recorded', stored.user_id is not null,
    'creator_name', nullif(btrim(creator.raw_user_meta_data ->> 'display_name'), ''),
    'deleter_recorded', stored.is_deleted and stored.deleted_by is not null,
    'deleter_name', nullif(btrim(deleter.raw_user_meta_data ->> 'display_name'), ''),
    'editor_name', to_jsonb(stored) ->> 'updated_by_name'
  )
  from public.shared_tasks stored
  left join auth.users creator on creator.id = stored.user_id
  left join auth.users deleter on stored.is_deleted and deleter.id = stored.deleted_by
  -- The supplied composite can be forged. Use only its task ID.
  where stored.id = ($1).id
    and (select auth.uid()) is not null
    and (
      (stored.group_id is null and stored.user_id = (select auth.uid()))
      or public.can_access_important_shared_task_group(stored.group_id)
    );
$$;

revoke all on function public.shared_task_actor_nicknames(public.shared_tasks) from public, anon, authenticated;
grant execute on function public.shared_task_actor_nicknames(public.shared_tasks) to authenticated;

notify pgrst, 'reload schema';
commit;
