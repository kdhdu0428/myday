grant insert, update, delete on table public.diaries to anon;

drop policy diaries_public_read on public.diaries;
create policy diaries_public_crud on public.diaries
  for all to anon, authenticated
  using (true) with check (true);
