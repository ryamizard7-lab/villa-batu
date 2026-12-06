-- Tempat terdekat di sekitar villa (minimarket, warung, masjid, SPBU, wisata, dll).
-- Diisi otomatis dari OpenStreetMap lewat tombol di dashboard, dan bisa ditambah manual oleh owner/admin.
create table public.villa_nearby_places (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas (id) on delete cascade,
  category text not null check (category in ('harian', 'makan', 'ibadah', 'kesehatan', 'transportasi', 'wisata')),
  name text not null check (char_length(name) between 1 and 120),
  distance_m integer not null check (distance_m >= 0 and distance_m <= 50000),
  source text not null default 'manual' check (source in ('osm', 'manual')),
  created_at timestamptz not null default now()
);
create index villa_nearby_places_villa_idx on public.villa_nearby_places (villa_id, category, distance_m);

alter table public.villa_nearby_places enable row level security;
create policy "sekitar: publik lihat villa tayang" on public.villa_nearby_places
  for select using (private.is_villa_public(villa_id) or private.owns_villa(villa_id) or private.is_admin());
create policy "sekitar: owner & admin kelola" on public.villa_nearby_places
  for all to authenticated using (private.owns_villa(villa_id) or private.is_admin())
  with check (private.owns_villa(villa_id) or private.is_admin());
