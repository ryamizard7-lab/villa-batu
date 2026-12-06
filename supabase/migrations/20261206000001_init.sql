-- =====================================================================
-- villabatu: skema awal (PRD v2.2, bagian 6 "Model data")
-- Prinsip:
--   * RLS aktif di SEMUA tabel. Default: tidak ada akses, lalu dibuka per peran.
--   * Peran: anon (turis tanpa login), user (akun biasa), owner, admin.
--   * Nomor WA tujuan villa TIDAK bisa dibaca publik (FR-23): disimpan di
--     tabel villa_contacts yang hanya bisa dibaca owner villa & admin.
--     Server membaca nomor ini dengan secret key setelah form booking valid.
--   * Nama & catatan turis tidak disimpan (privasi, bagian 6).
--   * Semua waktu timestamptz; tanggal kalender pakai zona Asia/Jakarta.
-- =====================================================================

create extension if not exists pg_trgm;   -- deteksi nama mirip (FR-17)
create extension if not exists earthdistance cascade; -- radius 50 m (FR-17)

-- ---------- ENUM ----------
create type public.user_role as enum ('user', 'owner', 'admin');
create type public.subscription_status as enum ('pending', 'trial', 'active', 'expired');
create type public.villa_status as enum ('submitted', 'published', 'rejected', 'inactive', 'under_review');
create type public.rental_mode as enum ('nightly', 'hourly', 'both');
create type public.villa_relation as enum ('owner', 'manager');
create type public.area as enum ('batu', 'bumiaji', 'junrejo');
create type public.availability_source as enum ('villabatu', 'other', 'ical');
create type public.request_status as enum ('new', 'replied', 'deal', 'cancelled');
create type public.event_type as enum ('lihat_detail', 'klik_wa', 'kirim_form', 'buka_wa', 'pilih_tanggal', 'search');
create type public.report_category as enum ('listing', 'fraud', 'mismatch', 'dp_dispute', 'other');
create type public.report_status as enum ('new', 'in_progress', 'done');
create type public.review_status as enum ('published', 'flagged', 'hidden');
create type public.doc_type as enum ('ktp', 'selfie_ktp', 'ownership', 'verification_photo', 'nib', 'power_of_attorney');
create type public.blocklist_type as enum ('nik', 'wa', 'email', 'bank_account');

-- ---------- HELPER: updated_at ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- =====================================================================
-- PENGGUNA
-- =====================================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  phone_wa text,
  role public.user_role not null default 'user',
  -- data sensitif owner: hanya pemilik akun & admin yang bisa baca
  nik text,
  nib text,
  bank_account_name text,
  bank_account_verified boolean not null default false,
  verified_at timestamptz,          -- badge "Owner Terverifikasi"
  verified_by uuid references auth.users (id),
  privacy_agreed_at timestamptz,
  locked_until timestamptz,          -- FR-22 "Bukan saya"
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Fungsi peran. SECURITY DEFINER agar tidak memicu RLS rekursif.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Profil dibuat otomatis saat akun baru terdaftar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Pengguna biasa tidak boleh menaikkan peran / status verifikasinya sendiri.
create or replace function public.guard_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.uid() is null then
    return new; -- admin atau proses server (secret key)
  end if;
  if new.role is distinct from old.role
     or new.verified_at is distinct from old.verified_at
     or new.verified_by is distinct from old.verified_by
     or new.bank_account_verified is distinct from old.bank_account_verified
     or new.locked_until is distinct from old.locked_until then
    raise exception 'Tidak diizinkan mengubah kolom ini';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_columns();

alter table public.profiles enable row level security;
create policy "profil: baca milik sendiri" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profil: ubah milik sendiri" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- =====================================================================
-- PAKET & LANGGANAN (FR-09, FR-11, FR-12)
-- =====================================================================
create table public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price_monthly integer not null check (price_monthly >= 0),  -- rupiah
  max_villas integer not null default 1 check (max_villas > 0),
  max_photos integer not null default 10 check (max_photos > 0),
  trial_days integer not null default 7 check (trial_days >= 0),
  display_priority integer not null default 0,  -- makin besar makin atas
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger packages_updated_at before update on public.packages
  for each row execute function public.set_updated_at();

alter table public.packages enable row level security;
create policy "paket: semua bisa lihat paket aktif" on public.packages
  for select using (is_active or public.is_admin());
create policy "paket: admin kelola" on public.packages
  for all using (public.is_admin()) with check (public.is_admin());

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  package_id uuid not null references public.packages (id),
  status public.subscription_status not null default 'pending',
  starts_at timestamptz,
  ends_at timestamptz,
  transfer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;
create policy "langganan: owner lihat miliknya" on public.subscriptions
  for select using (user_id = auth.uid() or public.is_admin());
create policy "langganan: hanya admin ubah" on public.subscriptions
  for all using (public.is_admin()) with check (public.is_admin());

-- Langganan yang membuat villa boleh tayang.
create or replace function public.has_live_subscription(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and s.status in ('trial', 'active')
      and (s.ends_at is null or s.ends_at > now())
  );
$$;

-- =====================================================================
-- VILLA
-- =====================================================================
create table public.villas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  slug text not null unique,
  area public.area not null,
  village text,
  address text,
  latitude double precision,
  longitude double precision,
  description text,
  rental_mode public.rental_mode not null default 'nightly',
  price_weekday integer check (price_weekday >= 0),   -- per malam
  price_weekend integer check (price_weekend >= 0),   -- per malam (Jum/Sab)
  price_hourly integer check (price_hourly >= 0),
  min_hours integer check (min_hours > 0),            -- diatur owner (FR-06)
  open_time time,                                     -- jam operasional per jam
  close_time time,
  capacity integer not null check (capacity > 0),
  bedrooms integer not null default 1,
  bathrooms integer not null default 1,
  rules text,
  relation public.villa_relation not null default 'owner',
  nib_number text,
  nib_verified_at timestamptz,
  nib_deadline date,                                  -- FR-16 (90 hari setelah ACC)
  calendar_confirmed_at timestamptz,                  -- FR-19
  ical_url text,
  status public.villa_status not null default 'submitted',
  rejection_reason text,
  duplicate_of uuid references public.villas (id),    -- FR-17
  approved_at timestamptz,
  approved_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hourly_needs_price check (rental_mode = 'nightly' or price_hourly is not null),
  constraint nightly_needs_price check (rental_mode = 'hourly' or price_weekday is not null)
);
create index villas_owner_idx on public.villas (owner_id);
create index villas_status_area_idx on public.villas (status, area);
create index villas_name_trgm on public.villas using gin (name gin_trgm_ops);
create trigger villas_updated_at before update on public.villas
  for each row execute function public.set_updated_at();

-- Villa tampil publik bila Tayang dan langganan owner Trial/Aktif (FR-01, FR-09).
create or replace function public.is_villa_public(p_villa uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.villas v
    where v.id = p_villa
      and v.status in ('published', 'under_review')
      and public.has_live_subscription(v.owner_id)
  );
$$;

create or replace function public.owns_villa(p_villa uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.villas where id = p_villa and owner_id = auth.uid());
$$;

-- Owner tidak boleh mengubah status/ACC sendiri; hanya admin.
create or replace function public.guard_villa_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.uid() is null then
    return new;
  end if;
  if new.owner_id is distinct from old.owner_id
     or new.approved_at is distinct from old.approved_at
     or new.approved_by is distinct from old.approved_by
     or new.nib_verified_at is distinct from old.nib_verified_at
     or new.nib_deadline is distinct from old.nib_deadline
     or new.duplicate_of is distinct from old.duplicate_of
     or new.rejection_reason is distinct from old.rejection_reason then
    raise exception 'Tidak diizinkan mengubah kolom ini';
  end if;
  -- Owner hanya boleh berpindah antara Tayang <-> Nonaktif.
  if new.status is distinct from old.status
     and not (old.status in ('published', 'inactive') and new.status in ('published', 'inactive')) then
    raise exception 'Status villa hanya bisa diubah admin';
  end if;
  return new;
end $$;
create trigger villas_guard before update on public.villas
  for each row execute function public.guard_villa_columns();

alter table public.villas enable row level security;
create policy "villa: publik lihat yang tayang" on public.villas
  for select using (public.is_villa_public(id) or owner_id = auth.uid() or public.is_admin());
create policy "villa: pengguna ajukan miliknya" on public.villas
  for insert with check (owner_id = auth.uid() and status = 'submitted');
create policy "villa: owner ubah miliknya" on public.villas
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy "villa: admin hapus" on public.villas
  for delete using (public.is_admin());

-- Kontak villa: TIDAK pernah dibaca anon (FR-23).
create table public.villa_contacts (
  villa_id uuid primary key references public.villas (id) on delete cascade,
  wa_number text not null,           -- format 62xxxxxxxxxx
  updated_at timestamptz not null default now()
);
alter table public.villa_contacts enable row level security;
create policy "kontak: owner & admin" on public.villa_contacts
  for all using (public.owns_villa(villa_id) or public.is_admin())
  with check (public.owns_villa(villa_id) or public.is_admin());

-- Perubahan sensitif menunggu tinjauan admin (FR-06, FR-15):
-- nama, alamat, foto sampul, nomor WA, nama rekening.
create table public.villa_pending_changes (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas (id) on delete cascade,
  requested_by uuid not null references public.profiles (id),
  changes jsonb not null,            -- { "name": "...", "wa_number": "..." }
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.villa_pending_changes enable row level security;
create policy "perubahan: owner lihat & ajukan" on public.villa_pending_changes
  for select using (public.owns_villa(villa_id) or public.is_admin());
create policy "perubahan: owner ajukan" on public.villa_pending_changes
  for insert with check (public.owns_villa(villa_id) and requested_by = auth.uid() and status = 'pending');
create policy "perubahan: admin putuskan" on public.villa_pending_changes
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------- FOTO ----------
create table public.villa_photos (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas (id) on delete cascade,
  storage_path text not null,        -- bucket villa-photos
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  alt_text text,
  created_at timestamptz not null default now()
);
create index villa_photos_villa_idx on public.villa_photos (villa_id, sort_order);

-- Batas foto mengikuti paket (FR-06, FR-11).
create or replace function public.enforce_photo_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_max integer;
  v_count integer;
begin
  if public.is_admin() or auth.uid() is null then return new; end if;
  select p.max_photos into v_max
  from public.villas v
  join public.subscriptions s on s.user_id = v.owner_id
  join public.packages p on p.id = s.package_id
  where v.id = new.villa_id;
  select count(*) into v_count from public.villa_photos where villa_id = new.villa_id;
  if v_max is not null and v_count >= v_max then
    raise exception 'Paket Anda maks. % foto', v_max;
  end if;
  return new;
end $$;
create trigger villa_photos_limit before insert on public.villa_photos
  for each row execute function public.enforce_photo_limit();

alter table public.villa_photos enable row level security;
create policy "foto: publik lihat villa tayang" on public.villa_photos
  for select using (public.is_villa_public(villa_id) or public.owns_villa(villa_id) or public.is_admin());
create policy "foto: owner kelola" on public.villa_photos
  for all using (public.owns_villa(villa_id) or public.is_admin())
  with check (public.owns_villa(villa_id) or public.is_admin());

-- ---------- FASILITAS ----------
create table public.facilities (
  id serial primary key,
  slug text not null unique,
  name text not null,
  icon text,                          -- nama ikon lucide
  sort_order integer not null default 0
);
alter table public.facilities enable row level security;
create policy "fasilitas: semua lihat" on public.facilities for select using (true);
create policy "fasilitas: admin kelola" on public.facilities
  for all using (public.is_admin()) with check (public.is_admin());

create table public.villa_facilities (
  villa_id uuid not null references public.villas (id) on delete cascade,
  facility_id integer not null references public.facilities (id) on delete cascade,
  primary key (villa_id, facility_id)
);
alter table public.villa_facilities enable row level security;
create policy "villa_fasilitas: publik lihat" on public.villa_facilities
  for select using (public.is_villa_public(villa_id) or public.owns_villa(villa_id) or public.is_admin());
create policy "villa_fasilitas: owner kelola" on public.villa_facilities
  for all using (public.owns_villa(villa_id) or public.is_admin())
  with check (public.owns_villa(villa_id) or public.is_admin());

-- =====================================================================
-- KALENDER & HARGA KHUSUS (FR-02, FR-07, FR-19)
-- Hanya slot TERISI yang disimpan; sisanya dianggap kosong.
-- =====================================================================
create table public.availability (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas (id) on delete cascade,
  date date not null,
  start_time time,                    -- null = seharian (sewa per malam)
  end_time time,
  source public.availability_source not null default 'other',
  note text,                          -- catatan internal owner, tidak tampil publik
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  constraint slot_valid check (
    (start_time is null and end_time is null) or (start_time < end_time)
  )
);
create unique index availability_fullday_uniq on public.availability (villa_id, date) where start_time is null;
create index availability_villa_date_idx on public.availability (villa_id, date);

alter table public.availability enable row level security;
-- Publik boleh tahu slot terisi (tanpa catatan: pakai view public_availability).
create policy "kalender: owner & admin penuh" on public.availability
  for all using (public.owns_villa(villa_id) or public.is_admin())
  with check (public.owns_villa(villa_id) or public.is_admin());

create view public.public_availability
with (security_invoker = false) as
  select a.villa_id, a.date, a.start_time, a.end_time
  from public.availability a
  where public.is_villa_public(a.villa_id);
grant select on public.public_availability to anon, authenticated;

-- Setiap perubahan kalender = konfirmasi kesegaran (FR-19).
create or replace function public.touch_calendar_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.villas set calendar_confirmed_at = now()
  where id = coalesce(new.villa_id, old.villa_id);
  return null;
end $$;
create trigger availability_touch after insert or update or delete on public.availability
  for each row execute function public.touch_calendar_confirmed();

create table public.special_prices (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  price_nightly integer check (price_nightly >= 0),
  price_hourly integer check (price_hourly >= 0),
  label text,                         -- mis. "Nataru"
  created_at timestamptz not null default now(),
  constraint range_valid check (start_date <= end_date)
);
create index special_prices_villa_idx on public.special_prices (villa_id, start_date);
alter table public.special_prices enable row level security;
create policy "harga_khusus: publik lihat" on public.special_prices
  for select using (public.is_villa_public(villa_id) or public.owns_villa(villa_id) or public.is_admin());
create policy "harga_khusus: owner & admin kelola" on public.special_prices
  for all using (public.owns_villa(villa_id) or public.is_admin())
  with check (public.owns_villa(villa_id) or public.is_admin());

-- =====================================================================
-- PERMINTAAN BOOKING & STATISTIK (FR-03, FR-08, FR-24, FR-27)
-- Ditulis hanya oleh server (secret key) setelah validasi + rate limit.
-- =====================================================================
create table public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas (id) on delete cascade,
  mode text not null check (mode in ('nightly', 'hourly')),
  check_in date not null,
  check_out date,
  start_time time,
  end_time time,
  arrival_time time,
  guests integer not null check (guests > 0),
  session_id text not null,
  visitor_id text,
  utm jsonb,
  status public.request_status not null default 'new',
  status_changed_at timestamptz,
  created_at timestamptz not null default now()
);
create index booking_requests_villa_idx on public.booking_requests (villa_id, created_at desc);
alter table public.booking_requests enable row level security;
create policy "permintaan: owner lihat miliknya" on public.booking_requests
  for select using (public.owns_villa(villa_id) or public.is_admin());
create policy "permintaan: owner ubah status" on public.booking_requests
  for update using (public.owns_villa(villa_id) or public.is_admin())
  with check (public.owns_villa(villa_id) or public.is_admin());

create table public.events (
  id bigint generated always as identity primary key,
  type public.event_type not null,
  villa_id uuid references public.villas (id) on delete cascade,
  visitor_id text,                    -- ID anonim acak, bukan identitas pribadi
  session_id text,
  device text,                        -- mobile / desktop / tablet
  source text,                        -- google / instagram / facebook / ads / direct
  utm jsonb,
  props jsonb,
  created_at timestamptz not null default now()
);
create index events_villa_time_idx on public.events (villa_id, created_at desc);
create index events_dedupe_idx on public.events (villa_id, visitor_id, type, created_at desc);
alter table public.events enable row level security;
create policy "event: admin lihat" on public.events for select using (public.is_admin());
-- insert hanya lewat server (secret key mem-bypass RLS)

create table public.daily_stats (
  villa_id uuid not null references public.villas (id) on delete cascade,
  day date not null,
  views integer not null default 0,
  unique_visitors integer not null default 0,
  wa_clicks integer not null default 0,
  forms integer not null default 0,
  by_source jsonb not null default '{}',
  by_device jsonb not null default '{}',
  primary key (villa_id, day)
);
alter table public.daily_stats enable row level security;
create policy "statistik: owner lihat miliknya" on public.daily_stats
  for select using (public.owns_villa(villa_id) or public.is_admin());

-- =====================================================================
-- LAPORAN, ULASAN, VERIFIKASI, BLOKIR
-- =====================================================================
create table public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid references public.villas (id) on delete set null,
  category public.report_category not null,
  description text not null,
  contact text,
  evidence_paths text[] not null default '{}' check (cardinality(evidence_paths) <= 5),
  device_fingerprint text,
  suspicious boolean not null default false,  -- FR-21 pola mencurigakan
  status public.report_status not null default 'new',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger listing_reports_updated_at before update on public.listing_reports
  for each row execute function public.set_updated_at();
alter table public.listing_reports enable row level security;
create policy "laporan: admin" on public.listing_reports
  for all using (public.is_admin()) with check (public.is_admin());
-- insert dari publik lewat server action (captcha + rate limit)

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas (id) on delete cascade,
  token text not null unique,
  token_expires_at timestamptz not null,
  stay_date date not null,
  guest_label text,                   -- nama tamu untuk owner (tidak tampil)
  display_name text,                  -- "Dina S."
  rating smallint check (rating between 1 and 5),
  body text check (char_length(body) <= 1000),
  owner_reply text,
  device_fingerprint text,
  status public.review_status,
  hidden_reason text,
  created_by uuid references auth.users (id),
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
create policy "ulasan: publik lihat yang tayang" on public.reviews
  for select using (
    (status = 'published' and public.is_villa_public(villa_id))
    or public.owns_villa(villa_id) or public.is_admin()
  );
create policy "ulasan: admin kelola" on public.reviews
  for all using (public.is_admin()) with check (public.is_admin());

create table public.verification_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  villa_id uuid references public.villas (id) on delete cascade,
  type public.doc_type not null,
  storage_path text,                  -- null setelah file dihapus (KTP/selfie 30 hari)
  check_result text,
  checked_by uuid references auth.users (id),
  checked_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.verification_documents enable row level security;
create policy "dokumen: pemilik unggah" on public.verification_documents
  for insert with check (user_id = auth.uid() or public.is_admin());
create policy "dokumen: pemilik lihat metadata, admin penuh" on public.verification_documents
  for select using (user_id = auth.uid() or public.is_admin());
create policy "dokumen: admin ubah" on public.verification_documents
  for update using (public.is_admin()) with check (public.is_admin());

-- Checklist ACC (FR-10)
create table public.approval_checklists (
  villa_id uuid primary key references public.villas (id) on delete cascade,
  ktp_selfie_match boolean not null default false,
  name_matches_ownership boolean not null default false,
  call_or_visit boolean not null default false,
  photos_lens_ok boolean not null default false,
  maps_match boolean not null default false,
  bank_name_recorded boolean not null default false,
  checked_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
alter table public.approval_checklists enable row level security;
create policy "checklist: admin" on public.approval_checklists
  for all using (public.is_admin()) with check (public.is_admin());

create table public.blocklist (
  id uuid primary key default gen_random_uuid(),
  type public.blocklist_type not null,
  value_hash text not null,           -- sha256 dari nilai yang dinormalisasi
  reason text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  unique (type, value_hash)
);
alter table public.blocklist enable row level security;
create policy "blokir: admin" on public.blocklist
  for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- NOTIFIKASI & LOG
-- =====================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "notif: penerima lihat" on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());
create policy "notif: penerima tandai dibaca" on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.security_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete cascade,
  kind text not null,
  device_fingerprint text,
  detail jsonb,
  created_at timestamptz not null default now()
);
alter table public.security_logs enable row level security;
create policy "log keamanan: admin" on public.security_logs
  for select using (public.is_admin());

create table public.admin_activity_log (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id),
  action text not null,
  target_table text,
  target_id text,
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_activity_log enable row level security;
create policy "log admin: admin" on public.admin_activity_log
  for all using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- VIEW PUBLIK: kartu villa (tanpa data sensitif)
-- =====================================================================
create view public.public_villas
with (security_invoker = false) as
select
  v.id, v.slug, v.name, v.area, v.village, v.description,
  v.latitude, v.longitude,
  v.rental_mode, v.price_weekday, v.price_weekend, v.price_hourly,
  v.min_hours, v.open_time, v.close_time,
  v.capacity, v.bedrooms, v.bathrooms, v.rules, v.relation,
  (v.nib_verified_at is not null) as has_nib,
  v.calendar_confirmed_at,
  (p.verified_at is not null) as owner_verified,
  case when p.bank_account_verified then p.bank_account_name end as verified_bank_name,
  coalesce(pk.display_priority, 0) as display_priority,
  (select ph.storage_path from public.villa_photos ph
     where ph.villa_id = v.id order by ph.is_cover desc, ph.sort_order limit 1) as cover_path,
  (select round(avg(r.rating)::numeric, 1) from public.reviews r
     where r.villa_id = v.id and r.status = 'published') as rating_avg,
  (select count(*) from public.reviews r
     where r.villa_id = v.id and r.status = 'published') as rating_count
from public.villas v
join public.profiles p on p.id = v.owner_id
left join public.subscriptions s on s.user_id = v.owner_id
left join public.packages pk on pk.id = s.package_id
where public.is_villa_public(v.id);
grant select on public.public_villas to anon, authenticated;

-- =====================================================================
-- STORAGE
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('villa-photos', 'villa-photos', true),
       ('verification-docs', 'verification-docs', false),
       ('report-evidence', 'report-evidence', false)
on conflict (id) do nothing;

-- Foto villa: path "<villa_id>/<file>". Publik baca, owner villa tulis.
create policy "foto villa: owner unggah" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'villa-photos'
    and (public.owns_villa(((storage.foldername(name))[1])::uuid) or public.is_admin())
  );
create policy "foto villa: owner hapus" on storage.objects
  for delete to authenticated using (
    bucket_id = 'villa-photos'
    and (public.owns_villa(((storage.foldername(name))[1])::uuid) or public.is_admin())
  );

-- Dokumen verifikasi: path "<user_id>/<file>". Pemilik unggah, HANYA admin baca
-- (link sementara ≤ 10 menit dibuat server, FR-15).
create policy "dokumen: pemilik unggah" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'verification-docs'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
create policy "dokumen: admin baca" on storage.objects
  for select to authenticated using (bucket_id = 'verification-docs' and public.is_admin());
create policy "dokumen: admin hapus" on storage.objects
  for delete to authenticated using (bucket_id = 'verification-docs' and public.is_admin());

create policy "bukti laporan: admin baca" on storage.objects
  for select to authenticated using (bucket_id = 'report-evidence' and public.is_admin());
