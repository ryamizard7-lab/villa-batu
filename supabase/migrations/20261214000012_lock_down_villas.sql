-- Audit 14 Des: tutup celah data villa & jalankan aturan pengajuan di database.

-- ---------------------------------------------------------------- 1. Privasi
-- Publik (termasuk akun lain yang login) membaca villa hanya lewat public_villas().
drop policy "villa: publik lihat yang tayang" on public.villas;
create policy "villa: owner & admin lihat" on public.villas
  for select to authenticated using (owner_id = (select auth.uid()) or private.is_admin());

-- Titik peta publik dibulatkan ±100 m: alamat persis diberikan owner saat konfirmasi.
do $$
declare d text := pg_get_functiondef('public.public_villas()'::regprocedure);
begin
  d := replace(d, 'v.latitude, v.longitude,',
    'round(v.latitude::numeric, 3)::double precision, round(v.longitude::numeric, 3)::double precision,');
  if d not like '%round(v.latitude%' then raise exception 'public_villas tidak terbarui'; end if;
  execute d;
end $$;

-- ---------------------------------------------------------------- 2. Penjaga kolom
-- Villa yang belum di-ACC (diajukan/ditolak) bebas diubah owner; sesudahnya
-- perubahan sensitif hanya lewat villa_pending_changes (FR-06, FR-15).
create or replace function private.villa_is_draft(p_villa uuid)
returns boolean language sql stable security definer set search_path = public, private as $$
  select exists (select 1 from public.villas where id = p_villa and status in ('submitted', 'rejected'));
$$;

create or replace function private.guard_villa_columns()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if private.is_admin() or auth.uid() is null then
    return new;
  end if;
  if new.owner_id is distinct from old.owner_id
     or new.slug is distinct from old.slug
     or new.approved_at is distinct from old.approved_at
     or new.approved_by is distinct from old.approved_by
     or new.nib_verified_at is distinct from old.nib_verified_at
     or new.nib_deadline is distinct from old.nib_deadline
     or new.duplicate_of is distinct from old.duplicate_of
     or new.rejection_reason is distinct from old.rejection_reason then
    raise exception 'Tidak diizinkan mengubah kolom ini';
  end if;
  if old.status not in ('submitted', 'rejected')
     and (new.name is distinct from old.name
          or new.address is distinct from old.address
          or new.latitude is distinct from old.latitude
          or new.longitude is distinct from old.longitude
          or new.area is distinct from old.area
          or new.relation is distinct from old.relation) then
    raise exception 'Perubahan ini perlu persetujuan admin';
  end if;
  if new.status is distinct from old.status then
    if not ((old.status in ('published', 'inactive') and new.status in ('published', 'inactive'))
            or (old.status = 'rejected' and new.status = 'submitted')) then
      raise exception 'Status villa hanya bisa diubah admin';
    end if;
  end if;
  -- NIB opsional (Kucrut, 14 Des); bila diisi atau diganti, badge baru tampil setelah dicocokkan admin.
  if new.nib_number is distinct from old.nib_number then
    new.nib_verified_at := null;
  end if;
  return new;
end $$;

-- Pengajuan hanya lewat submit_villa().
drop policy "villa: pengguna ajukan miliknya" on public.villas;

drop policy "kontak: owner & admin" on public.villa_contacts;
create policy "kontak: owner & admin lihat" on public.villa_contacts
  for select to authenticated using (private.owns_villa(villa_id) or private.is_admin());
create policy "kontak: admin, atau owner sebelum ACC" on public.villa_contacts
  for all to authenticated
  using (private.is_admin() or (private.owns_villa(villa_id) and private.villa_is_draft(villa_id)))
  with check (private.is_admin() or (private.owns_villa(villa_id) and private.villa_is_draft(villa_id)));

create or replace function private.guard_villa_photos()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if private.is_admin() or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.storage_path not like new.villa_id::text || '/%' then
      raise exception 'Lokasi foto tidak valid';
    end if;
    if new.is_cover and exists (select 1 from public.villa_photos where villa_id = new.villa_id) then
      new.is_cover := false;
    end if;
    return new;
  end if;
  if new.villa_id is distinct from old.villa_id or new.storage_path is distinct from old.storage_path then
    raise exception 'Tidak diizinkan mengubah kolom ini';
  end if;
  if new.is_cover is distinct from old.is_cover and not private.villa_is_draft(new.villa_id) then
    raise exception 'Perubahan ini perlu persetujuan admin';
  end if;
  return new;
end $$;
create trigger villa_photos_guard before insert or update on public.villa_photos
  for each row execute function private.guard_villa_photos();

-- Email profil dipakai admin untuk mencari akun; nama rekening yang sudah
-- diverifikasi tampil ke turis. Keduanya tidak boleh diubah sendiri.
create or replace function private.guard_profile_columns()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if private.is_admin() or auth.uid() is null then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.email is distinct from old.email
     or new.verified_at is distinct from old.verified_at
     or new.verified_by is distinct from old.verified_by
     or new.bank_account_verified is distinct from old.bank_account_verified
     or new.locked_until is distinct from old.locked_until then
    raise exception 'Tidak diizinkan mengubah kolom ini';
  end if;
  if old.verified_at is not null
     and (new.bank_account_name is distinct from old.bank_account_name or new.nik is distinct from old.nik) then
    raise exception 'Perubahan ini perlu persetujuan admin';
  end if;
  return new;
end $$;

-- Email profil ikut berubah bila email login berubah.
create or replace function private.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function private.sync_profile_email();

-- ---------------------------------------------------------------- 3. Blokir & pengajuan
create or replace function private.norm_wa(p text)
returns text language sql immutable set search_path = public as $$
  select case
    when d ~ '^62[0-9]{8,13}$' then d
    when d ~ '^0[0-9]{8,13}$' then '62' || substr(d, 2)
    when d ~ '^8[0-9]{7,12}$' then '62' || d
  end from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') d) x;
$$;

create or replace function private.is_blocked(p_type public.blocklist_type, p_value text)
returns boolean language sql stable security definer set search_path = public, private as $$
  select exists (select 1 from public.blocklist
    where type = p_type and value_hash = encode(extensions.digest(p_value, 'sha256'), 'hex'));
$$;

/*
  Satu pintu pengajuan villa (FR-05, FR-15). Semua atau tidak sama sekali:
  tidak ada lagi villa tanpa dokumen atau tanpa nomor WA.
*/
create or replace function public.submit_villa(p jsonb)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  v_uid uuid := auth.uid();
  v_prof public.profiles%rowtype;
  v_id uuid;
  v_name text := trim(coalesce(p ->> 'name', ''));
  v_slug text;
  v_wa text := private.norm_wa(p ->> 'wa_number');
  v_nik text := regexp_replace(coalesce(p ->> 'nik', ''), '[^0-9]', '', 'g');
  v_bank text := trim(coalesce(p ->> 'bank_account_name', ''));
  v_lat double precision := (p ->> 'latitude')::double precision;
  v_lng double precision := (p ->> 'longitude')::double precision;
  v_mode public.rental_mode := (p ->> 'rental_mode')::public.rental_mode;
  v_rel public.villa_relation := (p ->> 'relation')::public.villa_relation;
  v_max integer;
  v_pkg uuid;
  v_doc record;
begin
  if v_uid is null then raise exception 'not_logged_in'; end if;
  select * into v_prof from public.profiles where id = v_uid for update;
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then
    raise exception 'email_unverified';
  end if;
  if char_length(v_name) not between 3 and 80 then raise exception 'invalid_name'; end if;
  if v_wa is null then raise exception 'invalid_wa'; end if;
  if v_nik !~ '^[0-9]{16}$' then raise exception 'invalid_nik'; end if;
  if char_length(v_bank) not between 3 and 80 then raise exception 'invalid_bank'; end if;
  if v_lat is null or v_lng is null or v_lat not between -8.1 and -7.6 or v_lng not between 112.3 and 112.8 then
    raise exception 'invalid_location';
  end if;
  if coalesce((p ->> 'capacity')::integer, 0) not between 1 and 500 then raise exception 'invalid_capacity'; end if;
  if (v_mode <> 'hourly' and coalesce((p ->> 'price_weekday')::integer, 0) < 1)
     or (v_mode <> 'nightly' and coalesce((p ->> 'price_hourly')::integer, 0) < 1) then
    raise exception 'invalid_price';
  end if;
  if coalesce((p ->> 'agree')::boolean, false) is not true then raise exception 'terms_required'; end if;
  if private.is_blocked('email', lower(v_prof.email)) or private.is_blocked('wa', v_wa) or private.is_blocked('nik', v_nik) then
    raise exception 'blocked';
  end if;
  if exists (select 1 from public.villas where owner_id = v_uid and status = 'submitted') then
    raise exception 'already_submitted';
  end if;
  select pk.max_villas into v_max from public.subscriptions s join public.packages pk on pk.id = s.package_id where s.user_id = v_uid;
  if v_max is not null and (select count(*) from public.villas where owner_id = v_uid and status <> 'rejected') >= v_max then
    raise exception 'package_full';
  end if;

  -- Dokumen wajib: harus benar-benar sudah terunggah ke folder milik akun ini.
  for v_doc in select * from jsonb_to_recordset(coalesce(p -> 'documents', '[]')) as x(type text, path text) loop
    if v_doc.path not like v_uid::text || '/%' or not exists (
      select 1 from storage.objects where bucket_id = 'verification-docs' and name = v_doc.path) then
      raise exception 'document_missing';
    end if;
  end loop;
  if (select count(distinct x.type) from jsonb_to_recordset(coalesce(p -> 'documents', '[]')) as x(type text, path text)
      where x.type in ('ktp', 'selfie_ktp', case when v_rel = 'manager' then 'power_of_attorney' else 'ownership' end)) < 3 then
    raise exception 'document_missing';
  end if;

  v_slug := trim(both '-' from left(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), 60));
  if v_slug = '' then v_slug := 'villa'; end if;
  if exists (select 1 from public.villas where slug = v_slug) then
    v_slug := v_slug || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  end if;

  insert into public.villas (owner_id, name, slug, area, village, address, latitude, longitude, description, rules,
    rental_mode, capacity, bedrooms, bathrooms, price_weekday, price_weekend, price_hourly, min_hours, open_time, close_time,
    relation, nib_number, status)
  values (v_uid, v_name, v_slug, (p ->> 'area')::public.area, nullif(left(trim(p ->> 'village'), 80), ''),
    nullif(left(trim(p ->> 'address'), 300), ''), v_lat, v_lng, nullif(left(trim(p ->> 'description'), 3000), ''),
    nullif(left(trim(p ->> 'rules'), 2000), ''), v_mode, (p ->> 'capacity')::integer,
    greatest(coalesce((p ->> 'bedrooms')::integer, 1), 0), greatest(coalesce((p ->> 'bathrooms')::integer, 1), 0),
    case when v_mode <> 'hourly' then (p ->> 'price_weekday')::integer end,
    case when v_mode <> 'hourly' then coalesce((p ->> 'price_weekend')::integer, (p ->> 'price_weekday')::integer) end,
    case when v_mode <> 'nightly' then (p ->> 'price_hourly')::integer end,
    case when v_mode <> 'nightly' then coalesce((p ->> 'min_hours')::integer, 3) end,
    case when v_mode <> 'nightly' then time '08:00' end, case when v_mode <> 'nightly' then time '22:00' end,
    v_rel, nullif(left(trim(p ->> 'nib_number'), 40), ''), 'submitted')
  returning id into v_id;

  insert into public.villa_contacts (villa_id, wa_number) values (v_id, v_wa);
  insert into public.villa_facilities (villa_id, facility_id)
    select v_id, f.id from public.facilities f
    where f.id::text in (select jsonb_array_elements_text(coalesce(p -> 'facilities', '[]')));
  insert into public.villa_custom_facilities (villa_id, name, sort_order)
    select v_id, t.name, (t.n - 1)::integer
    from jsonb_array_elements_text(coalesce(p -> 'custom_facilities', '[]')) with ordinality as t(name, n) where t.n <= 20;
  insert into public.verification_documents (user_id, villa_id, type, storage_path)
    select v_uid, v_id, x.type::public.doc_type, x.path
    from jsonb_to_recordset(p -> 'documents') as x(type text, path text);

  -- Data pemilik yang sudah terverifikasi tidak ditimpa oleh pengajuan berikutnya.
  if v_prof.verified_at is null then
    update public.profiles set nik = v_nik, bank_account_name = v_bank, phone_wa = coalesce(phone_wa, v_wa),
      privacy_agreed_at = now() where id = v_uid;
  else
    update public.profiles set privacy_agreed_at = now() where id = v_uid;
  end if;

  -- Paket pilihan menunggu ACC (FR-09).
  select id into v_pkg from public.packages where id::text = p ->> 'package_id' and is_active;
  if v_pkg is not null then
    insert into public.subscriptions (user_id, package_id, status) values (v_uid, v_pkg, 'pending')
    on conflict (user_id) do update set package_id = excluded.package_id where subscriptions.status = 'pending';
  end if;
  return v_id;
end $$;
revoke execute on function public.submit_villa(jsonb) from public, anon;
grant execute on function public.submit_villa(jsonb) to authenticated;

-- Ajukan ulang setelah ditolak (FR-05). Checklist lama dihapus supaya admin mengecek lagi.
create or replace function public.resubmit_villa(p_villa uuid)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if not private.owns_villa(p_villa) then raise exception 'forbidden'; end if;
  update public.villas set status = 'submitted' where id = p_villa and status = 'rejected';
  if not found then raise exception 'not_rejected'; end if;
  delete from public.approval_checklists where villa_id = p_villa;
end $$;
revoke execute on function public.resubmit_villa(uuid) from public, anon;
grant execute on function public.resubmit_villa(uuid) to authenticated;

-- Owner boleh menambah dokumen hanya untuk villanya sendiri.
drop policy "dokumen: pemilik unggah" on public.verification_documents;
create policy "dokumen: pemilik unggah" on public.verification_documents
  for insert to authenticated with check (
    private.is_admin()
    or (user_id = (select auth.uid()) and private.owns_villa(villa_id)
        and storage_path like (select auth.uid())::text || '/%' and checked_at is null));

-- ---------------------------------------------------------------- 4. ACC
create or replace function private.similar_villas(p_villa uuid)
returns table (id uuid, name text, slug text, status public.villa_status, distance_m integer)
language sql stable security definer set search_path = public, private, extensions as $$
  select o.id, o.name, o.slug, o.status, d.m
  from public.villas v
  join public.villas o on o.id <> v.id
  cross join lateral (select round(6371000 * 2 * asin(least(1, sqrt(
      power(sin(radians(o.latitude - v.latitude) / 2), 2)
      + cos(radians(v.latitude)) * cos(radians(o.latitude)) * power(sin(radians(o.longitude - v.longitude) / 2), 2)))))::integer as m) d
  where v.id = p_villa and (d.m <= 50 or similarity(lower(o.name), lower(v.name)) >= 0.6);
$$;

create or replace function public.admin_similar_villas(p_villa uuid)
returns table (id uuid, name text, slug text, status public.villa_status, distance_m integer)
language plpgsql stable security definer set search_path = public, private as $$
begin
  if not private.is_admin() then raise exception 'forbidden'; end if;
  return query select * from private.similar_villas(p_villa);
end $$;

create or replace function public.approve_villa(p_villa uuid, p_package uuid default null, p_distinct boolean default false)
returns text language plpgsql security definer set search_path = public, private as $$
declare
  v public.villas%rowtype;
  c public.approval_checklists%rowtype;
  s public.subscriptions%rowtype;
  pk public.packages%rowtype;
begin
  if not private.is_admin() then raise exception 'forbidden'; end if;
  select * into v from public.villas where id = p_villa for update;
  if not found then raise exception 'Villa tidak ditemukan.'; end if;
  if v.status <> 'submitted' then raise exception 'Villa ini tidak sedang menunggu ACC.'; end if;
  select * into c from public.approval_checklists where villa_id = p_villa;
  if not found or not (c.ktp_selfie_match and c.name_matches_ownership and c.call_or_visit
                       and c.photos_lens_ok and c.maps_match and c.bank_name_recorded) then
    raise exception 'Checklist belum lengkap.';
  end if;
  if (select count(*) from public.villa_photos where villa_id = p_villa) < 3 then raise exception 'Foto villa minimal 3.'; end if;
  if not exists (select 1 from public.villa_contacts where villa_id = p_villa) then raise exception 'Nomor WA villa belum diisi.'; end if;
  if v.latitude is null or v.longitude is null then raise exception 'Titik peta belum diisi.'; end if;
  if (select coalesce(trim(bank_account_name), '') = '' from public.profiles where id = v.owner_id) then
    raise exception 'Nama rekening owner belum diisi.';
  end if;
  if not p_distinct and exists (select 1 from private.similar_villas(p_villa)) then
    raise exception 'Kemungkinan duplikat. Centang "Villa berbeda" bila sudah dicek.';
  end if;

  update public.villas set status = 'published', approved_at = now(), approved_by = auth.uid(), rejection_reason = null,
    calendar_confirmed_at = coalesce(calendar_confirmed_at, now())
  where id = p_villa;
  update public.profiles set role = case when role = 'admin' then role else 'owner' end,
    verified_at = coalesce(verified_at, now()), verified_by = coalesce(verified_by, auth.uid()), bank_account_verified = true
  where id = v.owner_id;

  select * into s from public.subscriptions where user_id = v.owner_id;
  if not found or s.status = 'pending' then
    select * into pk from public.packages where id = coalesce(p_package, s.package_id);
    if not found then raise exception 'Pilih paket dulu.'; end if;
    insert into public.subscriptions (user_id, package_id, status, starts_at, ends_at)
    values (v.owner_id, pk.id, 'trial', now(), now() + make_interval(days => pk.trial_days))
    on conflict (user_id) do update set package_id = excluded.package_id, status = 'trial',
      starts_at = excluded.starts_at, ends_at = excluded.ends_at;
  end if;
  insert into public.admin_activity_log (admin_id, action, target_table, target_id, old_value, new_value)
  values (auth.uid(), 'acc_villa', 'villas', p_villa::text, jsonb_build_object('status', v.status), '{"status":"published"}');
  return case when private.has_live_subscription(v.owner_id) then 'live' else 'subscription_expired' end;
end $$;
revoke execute on function public.approve_villa(uuid, uuid, boolean), public.admin_similar_villas(uuid) from public, anon;
grant execute on function public.approve_villa(uuid, uuid, boolean), public.admin_similar_villas(uuid) to authenticated;

-- ---------------------------------------------------------------- 5. Batas berkas
update storage.buckets set file_size_limit = 6291456, allowed_mime_types = '{image/webp,image/jpeg,image/png}' where id = 'villa-photos';
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = '{image/webp,image/jpeg,image/png,image/heic,image/heif,application/pdf}' where id = 'verification-docs';
update storage.buckets set file_size_limit = 6291456, allowed_mime_types = '{image/webp,image/jpeg,image/png}' where id = 'report-evidence';

alter function private.today_wib() set search_path = public;
revoke execute on function private.guard_villa_photos(), private.sync_profile_email(), private.similar_villas(uuid),
  private.is_blocked(public.blocklist_type, text) from public, anon, authenticated;
