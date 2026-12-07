begin;

alter table share_groups_private.groups
  add column description text not null default '' check (char_length(description) <= 500),
  add column created_on date;

-- Older groups have no recorded creation date.
alter table share_groups_private.groups alter column created_on set default current_date;

create or replace function public.list_share_groups()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'description', g.description,
    'created_on', g.created_on,
    'owner_id', g.owner_id,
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

drop function public.create_share_group(text);
create function public.create_share_group(group_name text, group_description text default '')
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

  insert into share_groups_private.groups (owner_id, name, description)
  values (auth.uid(), btrim(group_name), btrim(group_description))
  returning id into new_group_id;

  return new_group_id;
end;
$$;

create function share_groups_private.require_group_participant(target_group_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  group_owner uuid;
begin
  select owner_id into group_owner
  from share_groups_private.groups where id = target_group_id
  for update;

  if account_id is null or not found then
    raise exception 'Group membership required' using errcode = '42501';
  end if;

  if group_owner <> account_id then
    perform 1 from share_groups_private.members
    where group_id = target_group_id and user_id = account_id
    for key share;

    if not found then
      raise exception 'Group membership required' using errcode = '42501';
    end if;
  end if;
end;
$$;

create function public.update_share_group(target_group_id uuid, group_name text, group_description text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform share_groups_private.require_group_participant(target_group_id);
  update share_groups_private.groups
  set name = btrim(group_name), description = btrim(group_description)
  where id = target_group_id;
end;
$$;

create or replace function public.add_share_group_member(target_group_id uuid, nickname text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  member_id uuid;
begin
  perform share_groups_private.require_group_participant(target_group_id);

  select id into strict member_id
  from auth.users
  where lower(nullif(btrim(raw_user_meta_data ->> 'display_name'), '')) = lower(btrim(nickname))
    and not coalesce(is_anonymous, false);

  if exists (select 1 from share_groups_private.groups where id = target_group_id and owner_id = member_id) then
    raise exception 'Account already owns the group' using errcode = '23505';
  end if;

  insert into share_groups_private.members (group_id, user_id)
  values (target_group_id, member_id);
end;
$$;

create function public.delete_share_group(target_group_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform share_groups_private.require_group_participant(target_group_id);
  delete from share_groups_private.groups where id = target_group_id;
end;
$$;

revoke all on function share_groups_private.require_group_participant(uuid) from public, anon, authenticated;
revoke all on function public.create_share_group(text, text), public.update_share_group(uuid, text, text),
  public.delete_share_group(uuid) from public, anon, authenticated;
grant execute on function public.create_share_group(text, text), public.update_share_group(uuid, text, text),
  public.delete_share_group(uuid) to authenticated;

commit;
