begin;

create function public.list_discoverable_groups()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title)
    order by g.title nulls last, g.id), '[]'::jsonb)
  from public.groups g
  where (select auth.uid()) is not null;
$$;

revoke all on function public.list_discoverable_groups() from public, anon, authenticated;
grant execute on function public.list_discoverable_groups() to authenticated;

notify pgrst, 'reload schema';
commit;
