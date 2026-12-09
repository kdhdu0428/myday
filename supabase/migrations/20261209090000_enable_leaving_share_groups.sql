begin;

create or replace function public.leave_share_group(target_group_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  delete from public.group_members m
  using public.groups g
  where m.group_id = target_group_id
    and m.user_id = account_id
    and g.id = m.group_id
    and g.admin_id <> account_id;
end;
$$;

revoke all on function public.leave_share_group(uuid) from public, anon, authenticated;
grant execute on function public.leave_share_group(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
