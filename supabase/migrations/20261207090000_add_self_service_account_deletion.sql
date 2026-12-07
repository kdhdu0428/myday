begin;

create function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- Serialize repeated deletion requests and hold the parent row until commit.
  perform 1 from auth.users where id = account_id for update;
  if not found then
    return;
  end if;

  delete from public.todos where user_id = account_id;
  delete from public.diaries where user_id = account_id;
  delete from auth.users where id = account_id;
end;
$$;

revoke all on function public.delete_own_account() from public, anon, authenticated;
grant execute on function public.delete_own_account() to authenticated;

commit;
