-- View SECURITY DEFINER diganti fungsi baca publik yang eksplisit.
-- Sengaja bisa dipanggil anon; HANYA mengembalikan kolom aman untuk villa tayang
-- (tanpa nomor WA, NIK, catatan kalender, dll). Peringatan linter 0028/0029 untuk
-- dua fungsi ini memang disengaja.
drop view if exists public.public_villas;
drop view if exists public.public_availability;

create or replace function public.public_villas()
returns table (
  id uuid, slug text, name text, area public.area, village text, description text,
  latitude double precision, longitude double precision,
  rental_mode public.rental_mode, price_weekday integer, price_weekend integer, price_hourly integer,
  min_hours integer, open_time time, close_time time,
  capacity integer, bedrooms integer, bathrooms integer, rules text, relation public.villa_relation,
  has_nib boolean, calendar_confirmed_at timestamptz, owner_verified boolean,
  verified_bank_name text, display_priority integer, cover_path text,
  rating_avg numeric, rating_count bigint
)
language sql stable security definer set search_path = public, private as $$
  select
    v.id, v.slug, v.name, v.area, v.village, v.description,
    v.latitude, v.longitude,
    v.rental_mode, v.price_weekday, v.price_weekend, v.price_hourly,
    v.min_hours, v.open_time, v.close_time,
    v.capacity, v.bedrooms, v.bathrooms, v.rules, v.relation,
    (v.nib_verified_at is not null),
    v.calendar_confirmed_at,
    (p.verified_at is not null),
    case when p.bank_account_verified then p.bank_account_name end,
    coalesce(pk.display_priority, 0),
    (select ph.storage_path from public.villa_photos ph
       where ph.villa_id = v.id order by ph.is_cover desc, ph.sort_order limit 1),
    (select round(avg(r.rating)::numeric, 1) from public.reviews r
       where r.villa_id = v.id and r.status = 'published'),
    (select count(*) from public.reviews r
       where r.villa_id = v.id and r.status = 'published')
  from public.villas v
  join public.profiles p on p.id = v.owner_id
  left join public.subscriptions s on s.user_id = v.owner_id
  left join public.packages pk on pk.id = s.package_id
  where private.is_villa_public(v.id);
$$;

create or replace function public.public_availability(p_from date default current_date, p_to date default (current_date + 190))
returns table (villa_id uuid, date date, start_time time, end_time time)
language sql stable security definer set search_path = public, private as $$
  select a.villa_id, a.date, a.start_time, a.end_time
  from public.availability a
  where a.date between p_from and p_to
    and private.is_villa_public(a.villa_id);
$$;

grant execute on function public.public_villas() to anon, authenticated;
grant execute on function public.public_availability(date, date) to anon, authenticated;
