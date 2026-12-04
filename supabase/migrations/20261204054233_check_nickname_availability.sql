create function public.is_nickname_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(btrim(candidate) <> '', false)
    and not exists (
      select 1
      from auth.users
      where lower(btrim(raw_user_meta_data ->> 'display_name')) = lower(btrim(candidate))
    );
$$;

revoke all on function public.is_nickname_available(text) from public;
grant execute on function public.is_nickname_available(text) to anon, authenticated;
