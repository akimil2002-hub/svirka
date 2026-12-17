-- Faza 5: prijedlozi pjesama od članova (svi članovi mogu predložiti)
create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  gig_id uuid not null references public.gigs(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);
create index suggestions_gig on public.suggestions (gig_id, created_at);

alter table public.suggestions enable row level security;
create policy "suggestions citanje" on public.suggestions for select to anon, authenticated using (true);
-- predložiti se može samo u aktivnoj svirci, i samo kao "pending"
create policy "suggestions predlog" on public.suggestions for insert to anon, authenticated
  with check (status = 'pending' and exists (select 1 from public.gigs g where g.id = gig_id and g.ended_at is null));
-- odgovara samo vođa te svirke
create policy "suggestions odgovor" on public.suggestions for update to authenticated
  using (exists (select 1 from public.gigs g where g.id = gig_id and g.leader_id = (select auth.uid())))
  with check (exists (select 1 from public.gigs g where g.id = gig_id and g.leader_id = (select auth.uid())));
