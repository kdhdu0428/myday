begin;

create function public.join_share_group(target_group_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  group_admin_id uuid;
begin
  if account_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select g.admin_id into group_admin_id
  from public.groups g
  where g.id = target_group_id
  for share;

  if not found then
    raise exception 'Group not found' using errcode = 'P0002';
  end if;

  if group_admin_id = account_id then
    return;
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (target_group_id, account_id, 'member')
  on conflict (group_id, user_id) do nothing;
end;
$$;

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
    'is_owner', g.admin_id = (select auth.uid()),
    'owner_name', coalesce(nullif(btrim(admin.raw_user_meta_data ->> 'display_name'), ''), '사용자'),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', member.id,
        'name', coalesce(nullif(btrim(member.raw_user_meta_data ->> 'display_name'), ''), '사용자')
      ) order by member.raw_user_meta_data ->> 'display_name', member.id)
      from public.group_members m
      join auth.users member on member.id = m.user_id
      where m.group_id = g.id and m.user_id <> g.admin_id
    ), '[]'::jsonb)
  ) order by g.title, g.id), '[]'::jsonb)
  from public.groups g
  join auth.users admin on admin.id = g.admin_id
  where g.admin_id = (select auth.uid()) or exists (
    select 1 from public.group_members m
    where m.group_id = g.id and m.user_id = (select auth.uid())
  );
$$;

revoke all on function public.join_share_group(uuid), public.list_share_groups()
  from public, anon, authenticated;
grant execute on function public.join_share_group(uuid), public.list_share_groups()
  to authenticated;

notify pgrst, 'reload schema';
commit;
