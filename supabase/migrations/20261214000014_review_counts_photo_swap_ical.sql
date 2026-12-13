-- Undangan ulasan yang belum diisi tidak boleh ikut terhitung atau tampil.
do $$
declare d text := pg_get_functiondef('public.public_villas()'::regprocedure);
begin
  d := replace(d, 'r.villa_id = v.id and r.status = ''published''', 'r.villa_id = v.id and r.status = ''published'' and r.submitted_at is not null');
  if (length(d) - length(replace(d, 'submitted_at is not null', ''))) / length('submitted_at is not null') <> 2 then raise exception 'public_villas tidak terbarui'; end if;
  execute d;
end $$;
create or replace function public.public_reviews(p_villa uuid)
returns table (id uuid, display_name text, rating smallint, body text, stay_date date, owner_reply text, submitted_at timestamptz)
language sql stable security definer set search_path = public, private as $$
  select r.id, r.display_name, r.rating, r.body, r.stay_date, r.owner_reply, r.submitted_at
  from public.reviews r
  where r.villa_id = p_villa and r.status = 'published' and r.submitted_at is not null and private.is_villa_public(p_villa)
  order by r.submitted_at desc limit 100;
$$;
create or replace function public.reply_review(p_id uuid, p_reply text)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if char_length(trim(coalesce(p_reply, ''))) not between 2 and 600 then raise exception 'invalid_reply'; end if;
  update public.reviews set owner_reply = trim(p_reply)
  where id = p_id and owner_reply is null and submitted_at is not null and status = 'published' and private.owns_villa(villa_id);
  if not found then raise exception 'forbidden'; end if;
end $$;

-- Berkas foto yang sudah dipakai tidak bisa ditukar diam-diam (hapus lalu unggah di lokasi yang sama).
create or replace function private.photo_path_used(p_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.villa_photos where storage_path = p_path);
$$;
grant execute on function private.photo_path_used(text) to authenticated;
drop policy "foto villa: owner unggah" on storage.objects;
create policy "foto villa: owner unggah" on storage.objects for insert to authenticated
  with check (bucket_id = 'villa-photos' and not private.photo_path_used(name)
    and (private.owns_villa(((storage.foldername(name))[1])::uuid) or private.is_admin()));

-- Menghapus sampul = mengganti sampul; untuk villa yang sudah di-ACC perlu admin.
create or replace function private.guard_photo_delete()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if not private.is_admin() and auth.uid() is not null and old.is_cover and not private.villa_is_draft(old.villa_id) then
    raise exception 'Perubahan ini perlu persetujuan admin';
  end if;
  return old;
end $$;
create trigger villa_photos_guard_delete before delete on public.villa_photos
  for each row execute function private.guard_photo_delete();

-- Batasi tumpukan dokumen per akun.
create or replace function private.doc_count(p_uid uuid)
returns bigint language sql stable security definer set search_path = public, storage as $$
  select count(*) from storage.objects where bucket_id = 'verification-docs' and name like p_uid::text || '/%';
$$;
grant execute on function private.doc_count(uuid) to authenticated;
drop policy "dokumen: pemilik unggah" on storage.objects;
create policy "dokumen: pemilik unggah" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification-docs'
    and (private.is_admin() or ((storage.foldername(name))[1] = (select auth.uid())::text and private.doc_count((select auth.uid())) < 40)));

-- Pelaku yang diblokir tidak bisa mengajukan ulang.
create or replace function public.resubmit_villa(p_villa uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare p public.profiles%rowtype;
begin
  if not private.owns_villa(p_villa) then raise exception 'forbidden'; end if;
  select * into p from public.profiles where id = auth.uid();
  if private.is_blocked('email', lower(p.email)) or (p.nik is not null and private.is_blocked('nik', p.nik))
     or exists (select 1 from public.villa_contacts c where c.villa_id = p_villa and private.is_blocked('wa', c.wa_number)) then
    raise exception 'blocked';
  end if;
  update public.villas set status = 'submitted' where id = p_villa and status = 'rejected';
  if not found then raise exception 'not_rejected'; end if;
  delete from public.approval_checklists where villa_id = p_villa;
end $$;

-- Sinkron iCal (FR-07).
alter table public.villas add column ical_synced_at timestamptz, add column ical_error text;
create or replace function public.apply_ical(p_villa uuid, p_dates date[], p_error text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_error is null then
    delete from public.availability where villa_id = p_villa and source = 'ical' and date >= current_date - 1 and not (date = any (p_dates));
    insert into public.availability (villa_id, date, source, note)
    select p_villa, d, 'ical', 'Sinkron kalender' from unnest(p_dates) d where d >= current_date
    on conflict do nothing;
    update public.villas set ical_synced_at = now(), ical_error = null, calendar_confirmed_at = now() where id = p_villa;
  else
    update public.villas set ical_synced_at = now(), ical_error = left(p_error, 200) where id = p_villa;
  end if;
end $$;
revoke execute on function public.apply_ical(uuid, date[], text) from public, anon, authenticated;
grant execute on function public.apply_ical(uuid, date[], text) to service_role;

create or replace function private.clear_ical()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.ical_synced_at := null; new.ical_error := null;
  delete from public.availability where villa_id = new.id and source = 'ical';
  return new;
end $$;
create trigger villas_clear_ical before update of ical_url on public.villas
  for each row when (old.ical_url is distinct from new.ical_url) execute function private.clear_ical();
