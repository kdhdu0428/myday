begin;

create schema share_groups_private;
revoke all on schema share_groups_private from public, anon, authenticated;

create table share_groups_private.groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60)
);

create index share_groups_owner_idx on share_groups_private.groups (owner_id);

create table share_groups_private.members (
  group_id uuid not null references share_groups_private.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (group_id, user_id)
);

create index share_group_members_user_idx on share_groups_private.members (user_id);
revoke all on all tables in schema share_groups_private from public, anon, authenticated;

create function public.list_share_groups()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'is_owner', g.owner_id = auth.uid(),
    'owner_name', coalesce(nullif(btrim(owner.raw_user_meta_data ->> 'display_name'), ''), '사용자'),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', member.id,
        'name', coalesce(nullif(btrim(member.raw_user_meta_data ->> 'display_name'), ''), '사용자')
      ) order by member.raw_user_meta_data ->> 'display_name', member.id)
      from share_groups_private.members m
      join auth.users member on member.id = m.user_id
      where m.group_id = g.id
    ), '[]'::jsonb)
  ) order by g.name, g.id), '[]'::jsonb)
  from share_groups_private.groups g
  join auth.users owner on owner.id = g.owner_id
  where g.owner_id = auth.uid() or exists (
    select 1 from share_groups_private.members m
    where m.group_id = g.id and m.user_id = auth.uid()
  );
$$;

create function public.create_share_group(group_name text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  new_group_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into share_groups_private.groups (owner_id, name)
  values (auth.uid(), btrim(group_name))
  returning id into new_group_id;

  return new_group_id;
end;
$$;

create function public.add_share_group_member(target_group_id uuid, nickname text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  member_id uuid;
begin
  if not exists (
    select 1 from share_groups_private.groups where id = target_group_id and owner_id = auth.uid()
  ) then
    raise exception 'Group owner required' using errcode = '42501';
  end if;

  select id into strict member_id
  from auth.users
  where lower(nullif(btrim(raw_user_meta_data ->> 'display_name'), '')) = lower(btrim(nickname))
    and not coalesce(is_anonymous, false);

  if member_id = auth.uid() then
    raise exception 'Account already owns the group' using errcode = '23505';
  end if;

  insert into share_groups_private.members (group_id, user_id)
  values (target_group_id, member_id);
end;
$$;

create function public.remove_share_group_member(target_group_id uuid, target_user_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from share_groups_private.groups where id = target_group_id and owner_id = auth.uid()
  ) then
    raise exception 'Group owner required' using errcode = '42501';
  end if;

  delete from share_groups_private.members
  where group_id = target_group_id and user_id = target_user_id;
end;
$$;

revoke all on function public.list_share_groups(), public.create_share_group(text),
  public.add_share_group_member(uuid, text), public.remove_share_group_member(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.list_share_groups(), public.create_share_group(text),
  public.add_share_group_member(uuid, text), public.remove_share_group_member(uuid, uuid)
  to authenticated;

commit;
