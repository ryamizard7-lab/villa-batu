-- Fasilitas tambahan yang ditulis sendiri oleh owner (di luar daftar baku public.facilities).
-- Nomor telepon & tautan ditolak: kontak owner tidak boleh bocor ke halaman publik.
create table public.villa_custom_facilities (
  villa_id uuid not null references public.villas (id) on delete cascade,
  name text not null check (
    name = btrim(name)
    and char_length(name) between 2 and 40
    and char_length(regexp_replace(name, '\D', '', 'g')) < 8
    and name !~* '(https?:|www\.|wa\.me|\.com|@)'
  ),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create unique index villa_custom_facilities_name_idx on public.villa_custom_facilities (villa_id, lower(name));

alter table public.villa_custom_facilities enable row level security;
create policy "fasilitas tambahan: publik lihat villa tayang" on public.villa_custom_facilities
  for select using (private.is_villa_public(villa_id) or private.owns_villa(villa_id) or private.is_admin());
create policy "fasilitas tambahan: owner & admin kelola" on public.villa_custom_facilities
  for all to authenticated using (private.owns_villa(villa_id) or private.is_admin())
  with check (private.owns_villa(villa_id) or private.is_admin());

grant select on public.villa_custom_facilities to anon;
grant select, insert, update, delete on public.villa_custom_facilities to authenticated;
