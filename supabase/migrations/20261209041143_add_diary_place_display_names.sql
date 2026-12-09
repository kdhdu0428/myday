alter table public.diary_places
add column display_name text check (
  char_length(display_name) between 1 and 80 and display_name ~ '[^[:space:]]'
);

grant update (display_name) on public.diary_places to authenticated;

create policy diary_places_owner_update_name on public.diary_places
for update to authenticated
using (exists (select 1 from public.diaries d where d.id = diary_id and d.user_id = (select auth.uid())))
with check (exists (select 1 from public.diaries d where d.id = diary_id and d.user_id = (select auth.uid())));

create function public.save_diary_with_named_places(
  p_id uuid, p_is_new boolean, p_date date, p_weather text, p_emotion text,
  p_gratitude text, p_status text, p_places jsonb
) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  perform public.save_diary_with_places(
    p_id, p_is_new, p_date, p_weather, p_emotion, p_gratitude, p_status, '{}'::text[]
  );

  insert into public.diary_places (diary_id, kakao_place_id, display_name)
  select p_id, place.kakao_place_id, btrim(place.display_name)
  from jsonb_to_recordset(p_places) as place(kakao_place_id text, display_name text)
  on conflict (diary_id, kakao_place_id) do update set display_name = excluded.display_name;
end;
$$;

revoke all on function public.save_diary_with_named_places(uuid, boolean, date, text, text, text, text, jsonb)
from public, anon, authenticated;
grant execute on function public.save_diary_with_named_places(uuid, boolean, date, text, text, text, text, jsonb)
to authenticated;
