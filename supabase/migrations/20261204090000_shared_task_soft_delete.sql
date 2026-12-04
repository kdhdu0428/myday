alter table public.shared_tasks
  add column if not exists is_deleted boolean not null default false,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid;

drop policy if exists shared_tasks_active_only on public.shared_tasks;
drop policy if exists shared_tasks_no_client_delete on public.shared_tasks;
drop policy if exists shared_tasks_delete_deleted_only on public.shared_tasks;

-- Constrain the existing public test CRUD policy even for direct API calls.
create policy shared_tasks_delete_deleted_only on public.shared_tasks
  as restrictive for delete to anon, authenticated
  using (is_deleted);

create or replace function public.shared_tasks_set_deletion_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_deleted and not old.is_deleted then
    new.deleted_by := auth.uid();
    new.deleted_at := statement_timestamp();
  elsif new.is_deleted then
    new.deleted_at := old.deleted_at;
    new.deleted_by := old.deleted_by;
  else
    new.deleted_at := null;
    new.deleted_by := null;
  end if;
  return new;
end;
$$;

create or replace trigger shared_tasks_set_deletion_metadata
  before update on public.shared_tasks
  for each row execute function public.shared_tasks_set_deletion_metadata();
