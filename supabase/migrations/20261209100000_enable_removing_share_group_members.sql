begin;

create or replace function public.remove_share_group_member(target_group_id uuid, target_user_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  perform 1 from public.groups
  where id = target_group_id and admin_id = account_id
  for share;

  if not found then
    raise exception 'Group administrator required' using errcode = '42501';
  end if;

  delete from public.group_members
  where group_id = target_group_id
    and user_id = target_user_id
    and user_id <> account_id;
end;
$$;

revoke all on function public.remove_share_group_member(uuid, uuid) from public, anon, authenticated;
grant execute on function public.remove_share_group_member(uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
