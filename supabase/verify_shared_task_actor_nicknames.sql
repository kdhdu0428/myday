-- Run in the Supabase SQL Editor after applying the actor nickname migration.
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'shared_tasks'
  and column_name in ('user_id', 'created_at', 'deleted_by', 'deleted_at', 'is_deleted', 'group_id')
order by ordinal_position;

select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.shared_tasks'::regclass and contype = 'f';

select rowsecurity from pg_tables
where schemaname = 'public' and tablename = 'shared_tasks';

select policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'shared_tasks'
order by policyname;

select tgname, tgenabled, pg_get_triggerdef(oid) as definition
from pg_trigger
where tgrelid = 'public.shared_tasks'::regclass and not tgisinternal
order by tgname;

select to_regprocedure('public.shared_task_actor_nicknames(public.shared_tasks)') as nickname_function,
  has_function_privilege('authenticated', 'public.shared_task_actor_nicknames(public.shared_tasks)', 'EXECUTE')
    as authenticated_can_execute,
  has_function_privilege('anon', 'public.shared_task_actor_nicknames(public.shared_tasks)', 'EXECUTE')
    as anonymous_can_execute;

begin;

-- Use existing group membership and profile data, and roll back the test tasks.
do $$
declare
  target_group uuid;
  creator_id uuid;
  deleter_id uuid;
  outsider_id uuid;
  creator_name text;
  deleter_name text;
  task_category text;
  task_id uuid;
  creation_time timestamptz;
  deletion_time timestamptz;
  actor_info jsonb;
  active_row public.shared_tasks;
begin
  select g.id, g.admin_id, m.user_id,
    nullif(btrim(a.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(b.raw_user_meta_data ->> 'display_name'), '')
  into target_group, creator_id, deleter_id, creator_name, deleter_name
  from public.groups g
  join public.group_members m on m.group_id = g.id and m.user_id <> g.admin_id
  join auth.users a on a.id = g.admin_id
  join auth.users b on b.id = m.user_id
  where nullif(btrim(a.raw_user_meta_data ->> 'display_name'), '') is not null
    and nullif(btrim(b.raw_user_meta_data ->> 'display_name'), '') is not null
  limit 1;

  if target_group is null then
    raise exception 'Verification needs a group with an admin and a separate member, both with nicknames';
  end if;

  select u.id into outsider_id
  from auth.users u
  where u.id <> creator_id and not exists (
    select 1 from public.group_members m
    where m.group_id = target_group and m.user_id = u.id
  )
  limit 1;

  foreach task_category in array array['공유 일정 및 업무', '프로젝트 진행사항 정리'] loop
    perform set_config('request.jwt.claim.sub', creator_id::text, true);
    perform set_config('role', 'authenticated', true);
    insert into public.shared_tasks (category, group_id, title, status)
    values (task_category, target_group, 'Nickname verification (rolled back)', 'saved')
    returning id, created_at into task_id, creation_time;

    select st.* into active_row
    from public.shared_tasks st where st.id = task_id and not st.is_deleted;
    select public.shared_task_actor_nicknames(active_row) into actor_info;
    if active_row.user_id is distinct from creator_id or creation_time is null
      or (actor_info ->> 'creator_name') is distinct from creator_name then
      raise exception 'Creator verification failed for %', task_category;
    end if;

    perform set_config('request.jwt.claim.sub', deleter_id::text, true);
    update public.shared_tasks st
    set title = 'Nickname verification (edited)', created_at = '2000-01-01'
    where st.id = task_id and not st.is_deleted;

    update public.shared_tasks st
    set is_deleted = true, deleted_by = creator_id, deleted_at = '2000-01-01'
    where st.id = task_id and not st.is_deleted;

    select st.* into active_row
    from public.shared_tasks st where st.id = task_id and st.is_deleted;
    select public.shared_task_actor_nicknames(active_row) into actor_info;
    deletion_time := active_row.deleted_at;
    if active_row.user_id is distinct from creator_id
      or active_row.created_at is distinct from creation_time
      or active_row.deleted_by is distinct from deleter_id
      or deletion_time is null or deletion_time = '2000-01-01'
      or (actor_info ->> 'creator_name') is distinct from creator_name
      or (actor_info ->> 'deleter_name') is distinct from deleter_name then
      raise exception 'Deleted task verification failed for %', task_category;
    end if;

    if outsider_id is not null then
      perform set_config('request.jwt.claim.sub', outsider_id::text, true);
      if exists (select 1 from public.shared_tasks st where st.id = task_id)
        or public.shared_task_actor_nicknames(active_row) is not null then
        raise exception 'An account outside the group can access the task or its nicknames';
      end if;
    end if;
  end loop;

  if outsider_id is null then
    raise notice 'Outside-group check skipped because no outside account exists';
  end if;
  raise notice 'Creator and deleter checks passed for both categories';
end;
$$;

rollback;
