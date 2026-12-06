-- =====================================================================
-- RPC publik: kirim form booking (FR-03, FR-23) & catat event (FR-08, FR-27)
-- Dipanggil langsung dari browser turis (tanpa login).
-- =====================================================================

-- IP klien dari header yang diteruskan gateway Supabase.
create or replace function private.client_ip()
returns text language sql stable set search_path = public, private as $$
  select nullif(split_part(coalesce(
    (current_setting('request.headers', true)::json ->> 'cf-connecting-ip'),
    (current_setting('request.headers', true)::json ->> 'x-forwarded-for'),
    ''), ',', 1), '');
$$;

create or replace function private.today_wib()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Jakarta')::date;
$$;

alter table public.booking_requests add column if not exists ip_hash text;
alter table public.events add column if not exists ip_hash text;
create index if not exists booking_requests_session_idx on public.booking_requests (session_id, created_at desc);
create index if not exists booking_requests_ip_idx on public.booking_requests (ip_hash, created_at desc);

-- Kiriman yang ditolak karena batas (dicatat untuk admin, FR-23).
create table if not exists public.rate_limit_hits (
  id bigint generated always as identity primary key,
  kind text not null,
  session_id text,
  ip_hash text,
  villa_id uuid,
  created_at timestamptz not null default now()
);
alter table public.rate_limit_hits enable row level security;
create policy "rate limit: admin" on public.rate_limit_hits for select using (private.is_admin());

-- Perbarui ringkasan harian (dibaca dashboard owner).
create or replace function private.bump_daily_stats(
  p_villa uuid, p_kind text, p_new_visitor boolean, p_source text, p_device text)
returns void language plpgsql set search_path = public, private as $$
declare
  v_day date := private.today_wib();
begin
  insert into public.daily_stats (villa_id, day) values (p_villa, v_day)
  on conflict (villa_id, day) do nothing;

  update public.daily_stats set
    views = views + case when p_kind = 'lihat_detail' then 1 else 0 end,
    unique_visitors = unique_visitors + case when p_kind = 'lihat_detail' and p_new_visitor then 1 else 0 end,
    wa_clicks = wa_clicks + case when p_kind = 'klik_wa' then 1 else 0 end,
    forms = forms + case when p_kind = 'kirim_form' then 1 else 0 end,
    by_source = case when p_kind = 'lihat_detail' then
      jsonb_set(by_source, array[coalesce(p_source, 'direct')],
        to_jsonb(coalesce((by_source ->> coalesce(p_source, 'direct'))::int, 0) + 1)) else by_source end,
    by_device = case when p_kind = 'lihat_detail' then
      jsonb_set(by_device, array[coalesce(p_device, 'unknown')],
        to_jsonb(coalesce((by_device ->> coalesce(p_device, 'unknown'))::int, 0) + 1)) else by_device end
  where villa_id = p_villa and day = v_day;
end $$;

-- ---------- track_event ----------
create or replace function public.track_event(
  p_type public.event_type,
  p_villa uuid default null,
  p_visitor text default null,
  p_session text default null,
  p_device text default null,
  p_source text default null,
  p_utm jsonb default null,
  p_props jsonb default null)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_ip text := encode(extensions.digest(coalesce(private.client_ip(), ''), 'sha256'), 'hex');
  v_new_visitor boolean;
begin
  if p_type = 'kirim_form' then
    return; -- hanya lewat submit_booking
  end if;
  if p_villa is not null and not private.is_villa_public(p_villa) then
    return;
  end if;
  -- View dari owner villa itu sendiri atau admin tidak dihitung.
  if p_villa is not null and (private.owns_villa(p_villa) or private.is_admin()) then
    return;
  end if;
  if p_visitor is null or length(p_visitor) > 64 or length(coalesce(p_session, '')) > 64 then
    return;
  end if;

  if p_type = 'lihat_detail' then
    -- Maks. 1 view per visitor per villa per 30 menit.
    if exists (select 1 from public.events e
               where e.villa_id = p_villa and e.visitor_id = p_visitor and e.type = 'lihat_detail'
                 and e.created_at > now() - interval '30 minutes') then
      return;
    end if;
    select not exists (select 1 from public.events e
               where e.villa_id = p_villa and e.visitor_id = p_visitor and e.type = 'lihat_detail'
                 and (e.created_at at time zone 'Asia/Jakarta')::date = private.today_wib())
      into v_new_visitor;
  end if;

  insert into public.events (type, villa_id, visitor_id, session_id, device, source, utm, props, ip_hash)
  values (p_type, p_villa, p_visitor, p_session, left(p_device, 16), left(p_source, 32), p_utm, p_props, v_ip);

  if p_villa is not null and p_type in ('lihat_detail', 'klik_wa') then
    perform private.bump_daily_stats(p_villa, p_type::text, coalesce(v_new_visitor, false), left(p_source, 32), left(p_device, 16));
  end if;
end $$;

-- ---------- submit_booking ----------
-- Validasi form, batas kiriman, catat permintaan (tanpa nama & catatan),
-- lalu kembalikan nomor WA tujuan. Nomor tidak pernah ada di halaman.
create or replace function public.submit_booking(
  p_villa uuid,
  p_mode text,
  p_check_in date,
  p_check_out date default null,
  p_start time default null,
  p_end time default null,
  p_arrival time default null,
  p_guests integer default 1,
  p_session text default null,
  p_visitor text default null,
  p_device text default null,
  p_source text default null,
  p_utm jsonb default null)
returns text language plpgsql security definer set search_path = public, private as $$
declare
  v public.villas%rowtype;
  v_wa text;
  v_ip text := encode(extensions.digest(coalesce(private.client_ip(), ''), 'sha256'), 'hex');
  v_today date := private.today_wib();
  v_hours numeric;
begin
  if p_session is null or length(p_session) > 64 then
    raise exception 'invalid_session';
  end if;

  -- Batas: 10 per sesi per jam, 30 per IP per hari (FR-23).
  if (select count(*) from public.booking_requests
      where session_id = p_session and created_at > now() - interval '1 hour') >= 10
     or (select count(*) from public.booking_requests
      where ip_hash = v_ip and created_at > now() - interval '1 day') >= 30 then
    insert into public.rate_limit_hits (kind, session_id, ip_hash, villa_id)
    values ('booking', p_session, v_ip, p_villa);
    raise exception 'rate_limited';
  end if;

  select * into v from public.villas where id = p_villa;
  if not found or not private.is_villa_public(p_villa) then
    raise exception 'villa_unavailable';
  end if;
  if p_guests is null or p_guests < 1 or p_guests > v.capacity then
    raise exception 'invalid_guests';
  end if;
  if p_check_in is null or p_check_in < v_today or p_check_in > v_today + 365 then
    raise exception 'invalid_dates';
  end if;

  if p_mode = 'nightly' then
    if v.rental_mode = 'hourly' or p_check_out is null or p_check_out <= p_check_in
       or p_check_out - p_check_in > 30 then
      raise exception 'invalid_dates';
    end if;
    if exists (select 1 from public.availability a
               where a.villa_id = p_villa and a.date >= p_check_in and a.date < p_check_out) then
      raise exception 'dates_taken';
    end if;
  elsif p_mode = 'hourly' then
    if v.rental_mode = 'nightly' or p_start is null or p_end is null or p_end <= p_start then
      raise exception 'invalid_hours';
    end if;
    v_hours := extract(epoch from (p_end - p_start)) / 3600;
    if v.min_hours is not null and v_hours < v.min_hours then
      raise exception 'below_min_hours';
    end if;
    if (v.open_time is not null and p_start < v.open_time)
       or (v.close_time is not null and p_end > v.close_time) then
      raise exception 'outside_hours';
    end if;
    if exists (select 1 from public.availability a
               where a.villa_id = p_villa and a.date = p_check_in
                 and (a.start_time is null or (a.start_time < p_end and a.end_time > p_start))) then
      raise exception 'dates_taken';
    end if;
  else
    raise exception 'invalid_mode';
  end if;

  select wa_number into v_wa from public.villa_contacts where villa_id = p_villa;
  if v_wa is null then
    raise exception 'villa_unavailable';
  end if;

  insert into public.booking_requests
    (villa_id, mode, check_in, check_out, start_time, end_time, arrival_time, guests,
     session_id, visitor_id, utm, ip_hash)
  values
    (p_villa, p_mode, p_check_in, case when p_mode = 'nightly' then p_check_out end,
     p_start, p_end, p_arrival, p_guests, p_session, left(p_visitor, 64), p_utm, v_ip);

  insert into public.events (type, villa_id, visitor_id, session_id, device, source, utm, props, ip_hash)
  values ('kirim_form', p_villa, left(p_visitor, 64), p_session, left(p_device, 16), left(p_source, 32), p_utm,
          jsonb_build_object('mode', p_mode, 'guests', p_guests,
                             'lama', case when p_mode = 'nightly' then p_check_out - p_check_in else v_hours end,
                             'jarak_hari_ke_check_in', p_check_in - v_today),
          v_ip);

  if not (private.owns_villa(p_villa) or private.is_admin()) then
    perform private.bump_daily_stats(p_villa, 'kirim_form', false, left(p_source, 32), left(p_device, 16));
  end if;

  return v_wa;
end $$;

revoke execute on function private.bump_daily_stats(uuid, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.track_event(public.event_type, uuid, text, text, text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.submit_booking(uuid, text, date, date, time, time, time, integer, text, text, text, text, jsonb) to anon, authenticated;
