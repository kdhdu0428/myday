begin;

create extension if not exists pgcrypto with schema extensions;
create schema account_recovery_private;
revoke all on schema account_recovery_private from public, anon, authenticated;

create table account_recovery_private.codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  recovery_hash bytea not null unique,
  temporary_hash bytea unique,
  expires_at timestamptz
);
revoke all on account_recovery_private.codes from public, anon, authenticated;

create function public.issue_account_recovery_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  recovery_code text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  perform 1 from auth.users where id = account_id for update;
  if not found or not exists (
    select 1 from auth.sessions
    where user_id = account_id and id = (auth.jwt() ->> 'session_id')::uuid
  ) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into account_recovery_private.codes (user_id, recovery_hash)
  values (account_id, extensions.digest(recovery_code, 'sha256'))
  on conflict (user_id) do update
    set recovery_hash = excluded.recovery_hash, temporary_hash = null, expires_at = null;
  return recovery_code;
end;
$$;

create function public.exchange_account_recovery_code(recovery_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  temporary_password text;
begin
  if recovery_code is null or recovery_code !~ '^[0-9a-f]{48}$' then
    return null;
  end if;

  temporary_password := encode(extensions.gen_random_bytes(16), 'hex');
  update account_recovery_private.codes
  set temporary_hash = extensions.digest(temporary_password, 'sha256'),
      expires_at = clock_timestamp() + interval '10 minutes'
  where recovery_hash = extensions.digest(recovery_code, 'sha256');
  if not found then
    return null;
  end if;
  return temporary_password;
end;
$$;

create function public.reset_password_with_temporary_password(temporary_password text, new_password text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  token_hash bytea;
  account_id uuid;
begin
  if temporary_password is null or temporary_password !~ '^[0-9a-f]{32}$'
    or new_password is null or char_length(new_password) < 6 or octet_length(new_password) > 72 then
    return false;
  end if;

  token_hash := extensions.digest(temporary_password, 'sha256');
  select user_id into account_id
  from account_recovery_private.codes where temporary_hash = token_hash;

  -- Keep the same lock order as code issuance and account deletion.
  perform 1 from auth.users where id = account_id for update;
  if not found then
    return false;
  end if;

  delete from account_recovery_private.codes
  where user_id = account_id and temporary_hash = token_hash and expires_at > clock_timestamp();
  if not found then
    return false;
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf', 10)),
      updated_at = now(),
      recovery_token = '',
      recovery_sent_at = null
  where id = account_id;

  delete from auth.sessions where user_id = account_id;
  return true;
end;
$$;

revoke all on function public.issue_account_recovery_code() from public, anon, authenticated;
revoke all on function public.exchange_account_recovery_code(text) from public, anon, authenticated;
revoke all on function public.reset_password_with_temporary_password(text, text) from public, anon, authenticated;
grant execute on function public.issue_account_recovery_code() to authenticated;
grant execute on function public.exchange_account_recovery_code(text) to anon, authenticated;
grant execute on function public.reset_password_with_temporary_password(text, text) to anon, authenticated;

commit;
