-- Sinkron iCal sepenuhnya di database: pg_net mengambil berkas, pg_cron membaca hasilnya.
select cron.unschedule('sinkron-ical');

create table private.ical_jobs (
  villa_id uuid primary key references public.villas (id) on delete cascade,
  request_id bigint not null,
  requested_at timestamptz not null default now()
);

-- Hanya layanan kalender yang dikenal (sama dengan src/lib/ical-hosts.ts), supaya server tidak bisa disuruh membuka alamat lain.
create or replace function private.ical_url_ok(p_url text)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(p_url ~* '^https://([a-z0-9-]+\.)*(airbnb\.(com|co|[a-z]{2}|com?\.[a-z]{2})|booking\.com|agoda\.com|vrbo\.com|trip\.com|tiket\.com|traveloka\.com|calendar\.google\.com)/[^\s\\]*$', false);
$$;

-- "20261224" / "20261224T070000Z" menjadi tanggal WIB.
create or replace function private.ical_day(p text)
returns date language plpgsql immutable set search_path = public as $$
begin
  if p ~ '^\d{8}T\d{6}Z$' then
    return ((to_timestamp(p, 'YYYYMMDD"T"HH24MISS')::timestamp at time zone 'UTC') at time zone 'Asia/Jakarta')::date;
  elsif p ~ '^\d{8}(T\d{6})?$' then
    return to_date(left(p, 8), 'YYYYMMDD');
  end if;
  return null;
exception when others then return null;
end $$;

create or replace function private.ical_dates(p_ics text, p_from date, p_to date)
returns date[] language plpgsql immutable set search_path = public, private as $$
declare ev text; a date; b date; res date[] := '{}';
begin
  for ev in select split_part(x, 'END:VEVENT', 1)
    from regexp_split_to_table(regexp_replace(replace(p_ics, E'\r', ''), E'\n[ \t]', '', 'g'), 'BEGIN:VEVENT') with ordinality as t(x, n) where n > 1
  loop
    continue when ev ~ '\nSTATUS:CANCELLED' or ev ~ '\nTRANSP:TRANSPARENT';
    a := private.ical_day(substring(ev from '\nDTSTART(?:;[^:\n]*)?:([0-9TZ]+)'));
    continue when a is null;
    b := coalesce(private.ical_day(substring(ev from '\nDTEND(?:;[^:\n]*)?:([0-9TZ]+)')), a + 1);
    if b <= a then b := a + 1; end if;
    -- Tanggal akhir = check-out, jadi malam itu tetap kosong.
    if least(b, p_to) > greatest(a, p_from) then
      res := res || array(select g::date from generate_series(greatest(a, p_from), least(b, p_to) - 1, interval '1 day') g);
    end if;
  end loop;
  return array(select distinct unnest(res));
end $$;

create or replace function private.ical_fetch(p_villa uuid default null)
returns void language plpgsql security definer set search_path = public, private as $$
declare v record;
begin
  for v in select id, ical_url from public.villas
    where ical_url is not null and (p_villa is null or id = p_villa) and (p_villa is not null or status in ('published', 'under_review', 'inactive'))
    order by ical_synced_at nulls first limit 200
  loop
    if private.ical_url_ok(v.ical_url) then
      insert into private.ical_jobs (villa_id, request_id)
      values (v.id, net.http_get(url := v.ical_url, headers := '{"accept":"text/calendar","user-agent":"Mozilla/5.0 (kompatibel; sinkron kalender)"}'::jsonb, timeout_milliseconds := 20000))
      on conflict (villa_id) do update set request_id = excluded.request_id, requested_at = now();
    else
      perform public.apply_ical(v.id, '{}', 'Alamat kalender tidak didukung');
    end if;
  end loop;
end $$;

create or replace function private.ical_apply()
returns void language plpgsql security definer set search_path = public, private as $$
declare j record; v_today date := private.today_wib();
begin
  for j in select q.villa_id, q.requested_at, r.id as rid, r.status_code, r.content, r.timed_out
    from private.ical_jobs q left join net._http_response r on r.id = q.request_id
    where r.id is not null or q.requested_at < now() - interval '3 minutes'
    for update of q skip locked
  loop
    begin
      if j.rid is null or j.status_code is null or j.status_code <> 200 then
        perform public.apply_ical(j.villa_id, '{}', 'Kalender tidak bisa dibuka' || coalesce(' (kode ' || j.status_code || ')', ''));
      elsif coalesce(j.content, '') not like '%BEGIN:VCALENDAR%' or length(j.content) > 3000000 then
        perform public.apply_ical(j.villa_id, '{}', 'Link itu bukan berkas kalender (.ics)');
      else
        perform public.apply_ical(j.villa_id, private.ical_dates(j.content, v_today, v_today + 400));
      end if;
    exception when others then
      perform public.apply_ical(j.villa_id, '{}', 'Isi kalender tidak bisa dibaca');
    end;
    delete from private.ical_jobs where villa_id = j.villa_id;
  end loop;
end $$;

create or replace function private.on_ical_url()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if new.ical_url is not null then perform private.ical_fetch(new.id); end if;
  return null;
end $$;
create trigger villas_fetch_ical after update of ical_url on public.villas
  for each row when (old.ical_url is distinct from new.ical_url) execute function private.on_ical_url();

revoke execute on function private.ical_url_ok(text), private.ical_day(text), private.ical_dates(text, date, date), private.ical_fetch(uuid),
  private.ical_apply(), private.on_ical_url(), private.clear_ical(), private.guard_photo_delete() from public, anon, authenticated;

select cron.schedule('ambil-ical', '20 */3 * * *', 'select private.ical_fetch()');
select cron.schedule('terapkan-ical', '* * * * *', 'select private.ical_apply()');
-- Riwayat cron tidak perlu disimpan lama.
select cron.schedule('bersih-cron', '30 1 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
