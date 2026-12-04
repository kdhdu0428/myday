-- Preserve existing duplicate names while preventing new claims for them.
lock table auth.users in share row exclusive mode;

create schema nickname_private;
revoke all on schema nickname_private from public, anon, authenticated;

create table nickname_private.claims (
  nickname text primary key,
  accounts bigint not null check (accounts >= 0)
);
revoke all on table nickname_private.claims from public, anon, authenticated;

insert into nickname_private.claims (nickname, accounts)
select lower(btrim(raw_user_meta_data ->> 'display_name')), count(*)
from auth.users
where nullif(btrim(raw_user_meta_data ->> 'display_name'), '') is not null
group by 1;

create function nickname_private.sync_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_nickname text;
  next_nickname text;
begin
  if tg_op <> 'INSERT' then
    previous_nickname := nullif(lower(btrim(old.raw_user_meta_data ->> 'display_name')), '');
  end if;
  if tg_op <> 'DELETE' then
    next_nickname := nullif(lower(btrim(new.raw_user_meta_data ->> 'display_name')), '');
  end if;
  if previous_nickname is not distinct from next_nickname then
    return null;
  end if;

  if next_nickname is not null then
    insert into nickname_private.claims (nickname, accounts) values (next_nickname, 1)
    on conflict (nickname) do nothing;
    if not found then
      raise exception 'Display name already in use' using errcode = '23505';
    end if;
  end if;

  if previous_nickname is not null then
    update nickname_private.claims
    set accounts = accounts - 1
    where nickname = previous_nickname;

    delete from nickname_private.claims
    where nickname = previous_nickname and accounts = 0;
  end if;

  return null;
end;
$$;
revoke all on function nickname_private.sync_claim() from public, anon, authenticated;

create trigger sync_auth_nickname_claim
after insert or update of raw_user_meta_data or delete on auth.users
for each row execute function nickname_private.sync_claim();
