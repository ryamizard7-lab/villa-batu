-- Permintaan booking, ulasan, notifikasi, dan pekerjaan harian (FR-14, FR-18, FR-21, FR-23, FR-24, FR-25).

-- ================================================================ Notifikasi
create or replace function private.notify(p_user uuid, p_kind text, p_title text, p_body text default null, p_link text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link) select p_user, p_kind, p_title, p_body, p_link where p_user is not null;
$$;
create or replace function private.notify_admins(p_kind text, p_title text, p_body text default null, p_link text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select id, p_kind, p_title, p_body, p_link from public.profiles where role = 'admin';
$$;
-- Penerima hanya boleh menandai dibaca.
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

create or replace function private.on_villa_status()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if new.status = 'submitted' then
    perform private.notify_admins('villa_submitted',
      case when tg_op = 'INSERT' then 'Pengajuan villa baru' else 'Villa diajukan ulang' end, new.name, '/admin/acc');
  elsif tg_op = 'UPDATE' and old.status = 'submitted' and new.status = 'published' then
    perform private.notify(new.owner_id, 'villa_approved', 'Villa kamu sudah tayang', new.name || ' disetujui admin.', '/owner');
  elsif tg_op = 'UPDATE' and new.status = 'rejected' then
    perform private.notify(new.owner_id, 'villa_rejected',
      case when old.status = 'submitted' then 'Pengajuan perlu diperbaiki' else 'Villa diturunkan admin' end,
      new.name || coalesce(': ' || new.rejection_reason, ''), '/owner/villa/' || new.id);
  end if;
  return null;
end $$;
create trigger villas_notify_insert after insert on public.villas for each row execute function private.on_villa_status();
create trigger villas_notify_status after update of status on public.villas
  for each row when (old.status is distinct from new.status) execute function private.on_villa_status();

create or replace function private.on_pending_change()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare v_name text;
begin
  select name into v_name from public.villas where id = new.villa_id;
  if tg_op = 'INSERT' then
    perform private.notify_admins('change_requested', 'Perubahan villa menunggu', v_name, '/admin/perubahan');
  elsif new.status <> old.status then
    perform private.notify(new.requested_by, 'change_' || new.status,
      case new.status when 'approved' then 'Perubahan disetujui' else 'Perubahan ditolak' end, v_name, '/owner/villa/' || new.villa_id);
  end if;
  return null;
end $$;
create trigger pending_changes_notify after insert or update on public.villa_pending_changes
  for each row execute function private.on_pending_change();

create or replace function private.on_report()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  perform private.notify_admins('report_new', 'Laporan baru dari turis', left(new.description, 120), '/admin/laporan');
  return null;
end $$;
create trigger reports_notify after insert on public.listing_reports for each row execute function private.on_report();

-- ================================================================ Permintaan booking
alter table public.booking_requests add column if not exists reminded_at timestamptz;
alter table public.booking_requests add column if not exists code text
  generated always as (upper(left(replace(id::text, '-', ''), 6))) stored;

-- Owner tidak boleh mengubah isi permintaan; status lewat set_request_status().
drop policy "permintaan: owner ubah status" on public.booking_requests;
revoke insert, update, delete on public.booking_requests from anon, authenticated;

create or replace function private.request_period(r public.booking_requests)
returns text language sql stable set search_path = public as $$
  select to_char(r.check_in, 'DD/MM/YYYY') || case
    when r.mode = 'nightly' then ' sampai ' || to_char(r.check_out, 'DD/MM/YYYY')
    else ', jam ' || to_char(r.start_time, 'HH24:MI') || '-' || to_char(r.end_time, 'HH24:MI') end;
$$;

create or replace function private.on_booking_request()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare v public.villas%rowtype;
begin
  select * into v from public.villas where id = new.villa_id;
  perform private.notify(v.owner_id, 'booking_new', 'Permintaan booking baru · ' || v.name,
    private.request_period(new) || ', ' || new.guests || ' orang. Kode ' || upper(left(replace(new.id::text, '-', ''), 6)) || '.', '/owner/permintaan');
  return null;
end $$;
create trigger booking_requests_notify after insert on public.booking_requests
  for each row execute function private.on_booking_request();

create or replace function public.set_request_status(p_id uuid, p_status public.request_status)
returns void language plpgsql security definer set search_path = public, private as $$
declare r public.booking_requests%rowtype; v_note text;
begin
  select * into r from public.booking_requests where id = p_id for update;
  if not found or not (private.owns_villa(r.villa_id) or private.is_admin()) then raise exception 'forbidden'; end if;
  if r.status = p_status then return; end if;
  v_note := 'Permintaan ' || r.code;
  update public.booking_requests set status = p_status, status_changed_at = now() where id = p_id;
  if p_status = 'deal' then
    if r.mode = 'nightly' then
      insert into public.availability (villa_id, date, source, note, created_by)
      select r.villa_id, g::date, 'villabatu', v_note, auth.uid()
      from generate_series(r.check_in, r.check_out - 1, interval '1 day') g
      on conflict do nothing;
    elsif not exists (select 1 from public.availability a where a.villa_id = r.villa_id and a.date = r.check_in
                      and (a.start_time is null or (a.start_time < r.end_time and a.end_time > r.start_time))) then
      insert into public.availability (villa_id, date, start_time, end_time, source, note, created_by)
      values (r.villa_id, r.check_in, r.start_time, r.end_time, 'villabatu', v_note, auth.uid());
    end if;
  elsif r.status = 'deal' then
    delete from public.availability where villa_id = r.villa_id and source = 'villabatu' and note = v_note;
  end if;
end $$;
revoke execute on function public.set_request_status(uuid, public.request_status) from public, anon;
grant execute on function public.set_request_status(uuid, public.request_status) to authenticated;

-- submit_booking: kembalikan {wa, code} atau {error}. Dulu memakai "raise exception",
-- sehingga catatan kiriman berlebih ikut terhapus dan tidak pernah sampai ke admin.
do $$
declare d text := pg_get_functiondef('public.submit_booking(uuid,text,date,date,time,time,time,integer,text,text,text,text,jsonb)'::regprocedure);
begin
  drop function public.submit_booking(uuid, text, date, date, time, time, time, integer, text, text, text, text, jsonb);
  d := replace(d, 'RETURNS text', 'RETURNS jsonb');
  d := regexp_replace(d, 'raise exception ''([a-z_]+)''', 'return jsonb_build_object(''error'', ''\1'')', 'g');
  d := replace(d, 'v_hours numeric;', 'v_hours numeric; v_id uuid := gen_random_uuid(); v_now time := (now() at time zone ''Asia/Jakarta'')::time;');
  d := replace(d, '(villa_id, mode, check_in,', '(id, villa_id, mode, check_in,');
  d := replace(d, '(p_villa, p_mode, p_check_in,', '(v_id, p_villa, p_mode, p_check_in,');
  d := replace(d, 'p_end <= p_start then', 'p_end <= p_start or (p_check_in = v_today and p_start <= v_now) then');
  d := replace(d, 'return v_wa;', 'return jsonb_build_object(''wa'', v_wa, ''code'', upper(left(replace(v_id::text, ''-'', ''''), 6)));');
  if d like '%raise exception%' or d not like '%v_id, p_villa, p_mode%' or d not like '%''code''%' or d not like '%p_start <= v_now%' or d not like '%(id, villa_id, mode%' then
    raise exception 'submit_booking tidak terbarui';
  end if;
  execute d;
end $$;
grant execute on function public.submit_booking(uuid, text, date, date, time, time, time, integer, text, text, text, text, jsonb) to anon, authenticated;

-- ================================================================ Laporan + bukti
do $$
declare d text := pg_get_functiondef('public.submit_report(uuid,public.report_category,text,text,text,text)'::regprocedure);
begin
  drop function public.submit_report(uuid, public.report_category, text, text, text, text);
  d := replace(d, 'RETURNS uuid', 'RETURNS jsonb');
  d := regexp_replace(d, 'raise exception ''([a-z_]+)''', 'return jsonb_build_object(''error'', ''\1'')', 'g');
  d := replace(d, 'return v_id;', 'return jsonb_build_object(''id'', v_id);');
  if d like '%raise exception%' or d not like '%jsonb_build_object(''id''%' then raise exception 'submit_report tidak terbarui'; end if;
  execute d;
end $$;
grant execute on function public.submit_report(uuid, public.report_category, text, text, text, text) to anon, authenticated;

-- Bukti: folder = id laporan yang baru dibuat (< 15 menit), maks. 5 gambar.
create or replace function private.can_attach_evidence(p_name text)
returns boolean language plpgsql stable security definer set search_path = public, storage as $$
declare v_id text := split_part(p_name, '/', 1);
begin
  return exists (select 1 from public.listing_reports where id::text = v_id and created_at > now() - interval '15 minutes')
    and (select count(*) from storage.objects where bucket_id = 'report-evidence' and name like v_id || '/%') < 5;
end $$;
grant execute on function private.can_attach_evidence(text) to anon, authenticated;
create policy "bukti laporan: pelapor unggah" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'report-evidence' and private.can_attach_evidence(name));

-- ================================================================ Ulasan
-- Token, nama tamu asli, dan sidik perangkat tidak boleh terbaca publik.
drop policy "ulasan: publik lihat yang tayang" on public.reviews;
create policy "ulasan: owner lihat miliknya" on public.reviews
  for select to authenticated using (private.owns_villa(villa_id) or private.is_admin());
alter table public.reviews add column if not exists ip_hash text;
revoke all on public.reviews from anon, authenticated;
grant select (id, villa_id, token, token_expires_at, stay_date, guest_label, display_name, rating, body, owner_reply, status, submitted_at, created_at)
  on public.reviews to authenticated;

create table public.owner_devices (
  user_id uuid not null references public.profiles (id) on delete cascade,
  fingerprint text not null,
  seen_at timestamptz not null default now(),
  primary key (user_id, fingerprint)
);
alter table public.owner_devices enable row level security;
revoke all on public.owner_devices from anon, authenticated;

create or replace function private.device_hash()
returns text language sql stable security definer set search_path = public, private as $$
  select encode(extensions.digest(coalesce(private.client_ip(), '') || '|' ||
    coalesce(current_setting('request.headers', true)::json ->> 'user-agent', ''), 'sha256'), 'hex');
$$;
create or replace function public.record_device(p_visitor text)
returns void language sql security definer set search_path = public, private as $$
  insert into public.owner_devices (user_id, fingerprint)
  select auth.uid(), f from unnest(array[left(p_visitor, 64), private.device_hash()]) f
  where auth.uid() is not null and f is not null
  on conflict (user_id, fingerprint) do update set seen_at = now();
$$;
revoke execute on function public.record_device(text) from public, anon;
grant execute on function public.record_device(text) to authenticated;

create or replace function public.create_review_invite(p_villa uuid, p_stay_date date, p_guest text)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare v_token text := encode(extensions.gen_random_bytes(18), 'hex'); v_month timestamptz := date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
begin
  if not (private.owns_villa(p_villa) or private.is_admin()) then raise exception 'forbidden'; end if;
  if p_stay_date is null or p_stay_date > private.today_wib() or p_stay_date < private.today_wib() - 180 then
    return jsonb_build_object('error', 'invalid_date');
  end if;
  if char_length(trim(coalesce(p_guest, ''))) not between 2 and 60 then return jsonb_build_object('error', 'invalid_guest'); end if;
  if not private.is_admin() then
    if private.villa_is_draft(p_villa) then return jsonb_build_object('error', 'not_live'); end if;
    if (select count(*) from public.reviews where villa_id = p_villa and created_at >= v_month)
       >= greatest(2, (select count(*) from public.booking_requests where villa_id = p_villa and created_at >= v_month)) then
      return jsonb_build_object('error', 'quota');
    end if;
  end if;
  insert into public.reviews (villa_id, token, token_expires_at, stay_date, guest_label, created_by)
  values (p_villa, v_token, now() + interval '30 days', p_stay_date, trim(p_guest), auth.uid());
  return jsonb_build_object('token', v_token);
end $$;
revoke execute on function public.create_review_invite(uuid, date, text) from public, anon;
grant execute on function public.create_review_invite(uuid, date, text) to authenticated;

create or replace function public.review_invite(p_token text)
returns jsonb language sql stable security definer set search_path = public, private as $$
  select coalesce((select jsonb_build_object(
      'state', case when r.submitted_at is not null then 'used' when r.token_expires_at < now() then 'expired' else 'open' end,
      'villa', v.name, 'slug', v.slug, 'stay_date', r.stay_date)
    from public.reviews r join public.villas v on v.id = r.villa_id where r.token = p_token), '{"state":"invalid"}');
$$;

create or replace function public.submit_review(p_token text, p_rating integer, p_name text, p_body text default null, p_visitor text default null)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  r public.reviews%rowtype; v_owner uuid; v_villa text; v_dev text := private.device_hash(); v_flag text;
  v_parts text[] := regexp_split_to_array(trim(regexp_replace(coalesce(p_name, ''), '[^[:alpha:] .''-]', '', 'g')), '\s+');
begin
  select * into r from public.reviews where token = p_token for update;
  if not found then return '{"error":"invalid"}'; end if;
  if r.submitted_at is not null then return '{"error":"used"}'; end if;
  if r.token_expires_at < now() then return '{"error":"expired"}'; end if;
  if p_rating is null or p_rating not between 1 and 5 then return '{"error":"rating"}'; end if;
  if char_length(coalesce(v_parts[1], '')) < 2 then return '{"error":"name"}'; end if;
  if char_length(coalesce(p_body, '')) > 1000 then return '{"error":"body"}'; end if;
  select owner_id, name into v_owner, v_villa from public.villas where id = r.villa_id;

  -- FR-18: perangkat owner, atau perangkat yang sama mengulas villa ini lagi dalam 90 hari.
  if exists (select 1 from public.owner_devices where user_id = v_owner and fingerprint in (p_visitor, v_dev)) then
    v_flag := 'Perangkat sama dengan perangkat owner';
  elsif exists (select 1 from public.reviews x where x.villa_id = r.villa_id and x.id <> r.id and x.submitted_at > now() - interval '90 days'
                and (x.device_fingerprint = left(p_visitor, 64) or x.ip_hash = v_dev)) then
    v_flag := 'Beberapa ulasan dari perangkat yang sama';
  end if;

  update public.reviews set rating = p_rating, body = nullif(trim(p_body), ''),
    display_name = initcap(left(v_parts[1], 30)) || coalesce(' ' || upper(left(v_parts[array_length(v_parts, 1)], 1)) || '.', '') ,
    device_fingerprint = left(p_visitor, 64), ip_hash = v_dev, submitted_at = now(), hidden_reason = v_flag,
    status = case when v_flag is null then 'published'::public.review_status else 'flagged' end
  where id = r.id;
  if array_length(v_parts, 1) = 1 then
    update public.reviews set display_name = initcap(left(v_parts[1], 30)) where id = r.id;
  end if;
  if v_flag is null then
    perform private.notify(v_owner, 'review_new', 'Ulasan baru · ' || v_villa, p_rating || ' bintang', '/owner/ulasan');
  else
    perform private.notify_admins('review_flagged', 'Ulasan perlu dicek', v_villa || ': ' || v_flag, '/admin/ulasan');
  end if;
  return '{"ok":true}';
end $$;
grant execute on function public.review_invite(text), public.submit_review(text, integer, text, text, text) to anon, authenticated;

create or replace function public.public_reviews(p_villa uuid)
returns table (id uuid, display_name text, rating smallint, body text, stay_date date, owner_reply text, submitted_at timestamptz)
language sql stable security definer set search_path = public, private as $$
  select r.id, r.display_name, r.rating, r.body, r.stay_date, r.owner_reply, r.submitted_at
  from public.reviews r where r.villa_id = p_villa and r.status = 'published' and private.is_villa_public(p_villa)
  order by r.submitted_at desc limit 100;
$$;
grant execute on function public.public_reviews(uuid) to anon, authenticated;

create or replace function public.reply_review(p_id uuid, p_reply text)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if char_length(trim(coalesce(p_reply, ''))) not between 2 and 600 then raise exception 'invalid_reply'; end if;
  update public.reviews set owner_reply = trim(p_reply)
  where id = p_id and owner_reply is null and status = 'published' and private.owns_villa(villa_id);
  if not found then raise exception 'forbidden'; end if;
end $$;

create or replace function public.admin_reviews(p_status public.review_status default null)
returns table (id uuid, villa text, slug text, display_name text, guest_label text, rating smallint, body text, status public.review_status, reason text, submitted_at timestamptz)
language plpgsql stable security definer set search_path = public, private as $$
begin
  if not private.is_admin() then raise exception 'forbidden'; end if;
  return query select r.id, v.name, v.slug, r.display_name, r.guest_label, r.rating, r.body, r.status, r.hidden_reason, r.submitted_at
    from public.reviews r join public.villas v on v.id = r.villa_id
    where r.submitted_at is not null and (p_status is null or r.status = p_status) order by r.submitted_at desc limit 200;
end $$;
create or replace function public.moderate_review(p_id uuid, p_show boolean)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  if not private.is_admin() then raise exception 'forbidden'; end if;
  update public.reviews set status = case when p_show then 'published'::public.review_status else 'hidden' end where id = p_id and submitted_at is not null;
  insert into public.admin_activity_log (admin_id, action, target_table, target_id) values (auth.uid(), case when p_show then 'tayangkan_ulasan' else 'sembunyikan_ulasan' end, 'reviews', p_id::text);
end $$;
revoke execute on function public.reply_review(uuid, text), public.admin_reviews(public.review_status), public.moderate_review(uuid, boolean) from public, anon;
grant execute on function public.reply_review(uuid, text), public.admin_reviews(public.review_status), public.moderate_review(uuid, boolean) to authenticated;

-- ================================================================ Pekerjaan harian
create or replace function private.daily_jobs()
returns void language plpgsql security definer set search_path = public, private as $$
begin
  -- Langganan habis.
  perform private.notify(user_id, 'sub_expired', 'Langganan sudah berakhir', 'Villa kamu tidak tampil di publik sampai diperpanjang.', '/owner')
    from public.subscriptions where status in ('trial', 'active') and ends_at < now();
  update public.subscriptions set status = 'expired' where status in ('trial', 'active') and ends_at < now();
  -- Tiga hari sebelum habis (sekali per masa langganan).
  perform private.notify(s.user_id, 'sub_ending', 'Langganan hampir berakhir', 'Berakhir ' || to_char(s.ends_at at time zone 'Asia/Jakarta', 'DD/MM/YYYY') || '. Hubungi admin untuk memperpanjang.', '/owner')
    from public.subscriptions s where s.status in ('trial', 'active') and s.ends_at < now() + interval '3 days'
      and not exists (select 1 from public.notifications n where n.user_id = s.user_id and n.kind = 'sub_ending' and n.created_at > s.ends_at - interval '4 days');
  -- Kalender tidak disentuh 7 hari (paling sering sekali seminggu per villa).
  perform private.notify(v.owner_id, 'calendar_stale', 'Cek kalender ' || v.name, 'Sudah lebih dari 7 hari belum diperbarui. Tandai tanggal terisi atau tekan "Kalender masih benar".', '/owner/villa/' || v.id || '/kalender')
    from public.villas v where v.status = 'published' and coalesce(v.calendar_confirmed_at, v.created_at) < now() - interval '7 days'
      and not exists (select 1 from public.notifications n where n.user_id = v.owner_id and n.kind = 'calendar_stale'
                      and n.link = '/owner/villa/' || v.id || '/kalender' and n.created_at > now() - interval '7 days');
  -- Permintaan baru lebih dari 48 jam.
  perform private.notify(v.owner_id, 'booking_waiting', 'Permintaan belum ditandai', v.name || ', kode ' || r.code || '. Ubah statusnya jadi Dibalas, Deal, atau Batal.', '/owner/permintaan')
    from public.booking_requests r join public.villas v on v.id = r.villa_id
    where r.status = 'new' and r.reminded_at is null and r.created_at < now() - interval '48 hours';
  update public.booking_requests set reminded_at = now() where status = 'new' and reminded_at is null and created_at < now() - interval '48 hours';
  -- Bersih-bersih.
  delete from public.notifications where created_at < now() - interval '120 days';
  delete from public.rate_limit_hits where created_at < now() - interval '90 days';
end $$;

revoke execute on function private.notify(uuid, text, text, text, text), private.notify_admins(text, text, text, text),
  private.daily_jobs(), private.on_villa_status(), private.on_pending_change(), private.on_report(), private.on_booking_request(),
  private.request_period(public.booking_requests), private.device_hash() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('pekerjaan-harian', '15 0 * * *', 'select private.daily_jobs()');
