-- Faza 1: pjesme i svirka (soba)

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text,
  key text,
  bpm int,
  chordpro text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.gigs (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  leader_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  current_song_id uuid references public.songs(id) on delete set null,
  next_song_id uuid references public.songs(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Jedan aktivan kod u isto vrijeme
create unique index gigs_active_code on public.gigs (code) where ended_at is null;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger songs_touch before update on public.songs
  for each row execute function public.touch_updated_at();
create trigger gigs_touch before update on public.gigs
  for each row execute function public.touch_updated_at();

alter table public.songs enable row level security;
alter table public.gigs enable row level security;

-- Svi (i članovi bez naloga) čitaju pjesme i svirke
create policy "songs citanje" on public.songs for select to anon, authenticated using (true);
create policy "gigs citanje" on public.gigs for select to anon, authenticated using (true);

-- Pjesme mijenja samo prijavljeni (vođa). Nove prijave treba isključiti u Supabase.
create policy "songs pisanje" on public.songs for all to authenticated using (true) with check (true);

-- Svirku mijenja samo vođa koji ju je napravio
create policy "gigs pravljenje" on public.gigs for insert to authenticated with check (leader_id = auth.uid());
create policy "gigs izmjena" on public.gigs for update to authenticated using (leader_id = auth.uid()) with check (leader_id = auth.uid());

-- Realtime za svirku
alter publication supabase_realtime add table public.gigs;
