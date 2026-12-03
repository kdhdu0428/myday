grant select on table public.diaries to anon;

create policy diaries_public_read on public.diaries
  for select to anon, authenticated
  using (true);
