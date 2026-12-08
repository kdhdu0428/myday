begin;

create or replace function public.add_share_group_member(target_group_id uuid, nickname text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inviter_id uuid := auth.uid();
  group_admin_id uuid;
  invited_user_id uuid;
begin
  if inviter_id is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select g.admin_id into group_admin_id
  from public.groups g
  where g.id = target_group_id
  for share;

  if not found then
    raise exception 'Group membership required' using errcode = '42501';
  end if;

  if group_admin_id <> inviter_id then
    perform 1
    from public.group_members m
    where m.group_id = target_group_id and m.user_id = inviter_id
    for share;

    if not found then
      raise exception 'Group membership required' using errcode = '42501';
    end if;
  end if;

  select u.id into strict invited_user_id
  from auth.users u
  where lower(nullif(btrim(u.raw_user_meta_data ->> 'display_name'), '')) = lower(btrim(nickname))
    and not coalesce(u.is_anonymous, false)
  limit 2
  for key share;

  if invited_user_id = inviter_id then
    raise exception 'Cannot invite yourself' using errcode = 'PT422';
  end if;

  if invited_user_id = group_admin_id then
    raise exception 'User already belongs to the group' using errcode = '23505';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (target_group_id, invited_user_id, 'member')
  on conflict (group_id, user_id) do nothing;

  if not found then
    raise exception 'User already belongs to the group' using errcode = '23505';
  end if;
end;
$$;

revoke all on function public.add_share_group_member(uuid, text) from public, anon, authenticated;
grant execute on function public.add_share_group_member(uuid, text) to authenticated;

notify pgrst, 'reload schema';
commit;
