-- Faza 4: set liste. Redoslijed je niz id-jeva pjesama (jedna izmjena = jedan upis).
create table public.setlists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  song_ids uuid[] not null default '{}',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger setlists_touch before update on public.setlists
  for each row execute function public.touch_updated_at();

alter table public.setlists enable row level security;
create policy "setlists citanje" on public.setlists for select to anon, authenticated using (true);
create policy "setlists pisanje" on public.setlists for all to authenticated using (true) with check (true);

-- Svirka pamti set listu i šta je odsvirano
alter table public.gigs
  add column setlist_id uuid references public.setlists(id) on delete set null,
  add column played_ids uuid[] not null default '{}';
