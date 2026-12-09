create table public.diary_places (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries(id) on delete cascade,
  kakao_place_id text not null check (kakao_place_id ~ '^[0-9]{1,32}$'),
  created_at timestamptz not null default now(),
  unique (diary_id, kakao_place_id)
);

alter table public.diary_places enable row level security;
revoke all on public.diary_places from public, anon, authenticated;
grant select, insert on public.diary_places to authenticated;

create policy diary_places_owner_select on public.diary_places
for select to authenticated using (
  exists (select 1 from public.diaries d where d.id = diary_id and d.user_id = (select auth.uid()))
);

create policy diary_places_owner_insert on public.diary_places
for insert to authenticated with check (
  exists (select 1 from public.diaries d where d.id = diary_id and d.user_id = (select auth.uid()))
);

create function public.save_diary_with_places(
  p_id uuid, p_is_new boolean, p_date date, p_weather text, p_emotion text,
  p_gratitude text, p_status text, p_place_ids text[]
) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_is_new then
    insert into public.diaries (id, user_id, date, weather, emotion_diary, gratitude_diary, status)
    values (p_id, owner_id, p_date, p_weather, p_emotion, p_gratitude, p_status)
    on conflict (id) do nothing;
  end if;

  update public.diaries
  set date = p_date, weather = p_weather, emotion_diary = p_emotion,
      gratitude_diary = p_gratitude, status = p_status
  where id = p_id and user_id = owner_id;
  if not found then
    raise exception 'Diary unavailable' using errcode = '42501';
  end if;

  insert into public.diary_places (diary_id, kakao_place_id)
  select p_id, place_id from unnest(p_place_ids) as places(place_id)
  on conflict (diary_id, kakao_place_id) do nothing;
end;
$$;

revoke all on function public.save_diary_with_places(uuid, boolean, date, text, text, text, text, text[])
from public, anon, authenticated;
grant execute on function public.save_diary_with_places(uuid, boolean, date, text, text, text, text, text[])
to authenticated;
