begin;

create or replace function public.list_share_groups()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', coalesce(g.title, ''),
    'description', coalesce(g.description, ''),
    'created_on', g.created_at::date,
    'owner_id', g.admin_id,
    'is_owner', true,
    'owner_name', coalesce(nullif(btrim(admin.raw_user_meta_data ->> 'display_name'), ''), '사용자'),
    'members', '[]'::jsonb
  ) order by g.title, g.id), '[]'::jsonb)
  from public.groups g
  join auth.users admin on admin.id = g.admin_id
  where g.admin_id = (select auth.uid());
$$;

create or replace function public.create_share_group(group_name text, group_description text default '')
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  title text := btrim(group_name);
  description text := btrim(coalesce(group_description, ''));
  new_group_id uuid;
begin
  if account_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if title is null or char_length(title) not between 1 and 60 or char_length(description) > 500 then
    raise exception 'Invalid group title or description' using errcode = '22023';
  end if;

  insert into public.groups (admin_id, title, description)
  values (account_id, title, description)
  returning id into new_group_id;

  return new_group_id;
end;
$$;

create or replace function public.delete_share_group(target_group_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.groups
  where id = target_group_id and admin_id = auth.uid();

  if not found then
    raise exception 'Group administrator required' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.list_share_groups(), public.create_share_group(text, text),
  public.delete_share_group(uuid) from public, anon, authenticated;
grant execute on function public.list_share_groups(), public.create_share_group(text, text),
  public.delete_share_group(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
