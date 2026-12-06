-- Laporan listing & komplain dari publik (FR-04, FR-20, FR-21).
-- Tidak pernah menurunkan listing otomatis. Maks. 3 laporan per sesi per hari.
-- Pelapor yang melaporkan >= 3 villa berbeda dalam 7 hari ditandai "Pola mencurigakan".
alter table public.listing_reports add column if not exists session_id text;
alter table public.listing_reports add column if not exists ip_hash text;

create or replace function public.submit_report(
  p_villa uuid,
  p_category public.report_category,
  p_description text,
  p_contact text default null,
  p_session text default null,
  p_fingerprint text default null)
returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  v_ip text := encode(extensions.digest(coalesce(private.client_ip(), ''), 'sha256'), 'hex');
  v_id uuid;
  v_suspicious boolean;
begin
  if p_session is null or length(p_session) > 64 then raise exception 'invalid_session'; end if;
  if p_description is null or length(trim(p_description)) < 10 or length(p_description) > 3000 then
    raise exception 'invalid_description';
  end if;
  if (select count(*) from public.listing_reports
      where (session_id = p_session or ip_hash = v_ip) and created_at > now() - interval '1 day') >= 3 then
    insert into public.rate_limit_hits (kind, session_id, ip_hash, villa_id) values ('report', p_session, v_ip, p_villa);
    raise exception 'rate_limited';
  end if;
  if p_villa is not null and not exists (select 1 from public.villas where id = p_villa) then
    raise exception 'invalid_villa';
  end if;

  select count(distinct villa_id) >= 2 into v_suspicious
  from public.listing_reports
  where created_at > now() - interval '7 days'
    and villa_id is not null and villa_id is distinct from p_villa
    and (ip_hash = v_ip or (p_contact is not null and contact = p_contact)
         or (p_fingerprint is not null and device_fingerprint = p_fingerprint));

  insert into public.listing_reports (villa_id, category, description, contact, device_fingerprint, suspicious, session_id, ip_hash)
  values (p_villa, p_category, trim(p_description), nullif(trim(coalesce(p_contact, '')), ''), left(p_fingerprint, 64),
          coalesce(v_suspicious, false), p_session, v_ip)
  returning id into v_id;
  return v_id;
end $$;

grant execute on function public.submit_report(uuid, public.report_category, text, text, text, text) to anon, authenticated;
