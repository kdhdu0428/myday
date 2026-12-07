begin;

alter table public.shared_tasks
  add column created_by_name text,
  add column updated_by_name text,
  add column deleted_by_name text;

-- Fill older entries from the user IDs already recorded on the shared tasks.
update public.shared_tasks as task
set created_by_name = actors.author_name,
    deleted_by_name = actors.deleter_name
from (
  select item.id,
    nullif(btrim(author.raw_user_meta_data ->> 'display_name'), '') as author_name,
    nullif(btrim(deleter.raw_user_meta_data ->> 'display_name'), '') as deleter_name
  from public.shared_tasks as item
  left join auth.users as author on author.id = item.user_id
  left join auth.users as deleter on deleter.id = item.deleted_by and item.is_deleted
) as actors
where task.id = actors.id
  and (actors.author_name is not null or actors.deleter_name is not null);

create function public.shared_tasks_record_actors()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor_name text;
begin
  if auth.uid() is not null then
    actor_name := coalesce(
      nullif(btrim(auth.jwt() -> 'user_metadata' ->> 'display_name'), ''),
      '사용자'
    );
  end if;

  if tg_op = 'INSERT' then
    new.created_by_name := actor_name;
    new.updated_by_name := null;
    new.deleted_by_name := case when new.is_deleted then actor_name end;
    return new;
  end if;

  new.created_by_name := old.created_by_name;
  new.updated_by_name := old.updated_by_name;
  new.deleted_by_name := old.deleted_by_name;

  if row(new.category, new.title, new.date, new.content, new.notes, new.status)
    is distinct from row(old.category, old.title, old.date, old.content, old.notes, old.status) then
    new.updated_by_name := actor_name;
  end if;

  if new.is_deleted and not old.is_deleted then
    new.deleted_by_name := actor_name;
  elsif not new.is_deleted then
    new.deleted_by_name := null;
  end if;

  return new;
end;
$$;

create trigger shared_tasks_record_actors
  before insert or update on public.shared_tasks
  for each row execute function public.shared_tasks_record_actors();

commit;
