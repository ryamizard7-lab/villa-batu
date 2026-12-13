-- DATA CONTOH untuk pengembangan: 1 owner demo (login diaktifkan manual di database; sandi ada di .env.akun-demo, tidak ikut repo) + 6 villa, foto dari picsum.photos.
-- Hapus sebelum beta:  delete from auth.users where id = '00000000-0000-4000-8000-00000000d001';
do $$
declare
  v_owner uuid := '00000000-0000-4000-8000-00000000d001';
  v_pkg uuid;
  v_id uuid;
  r record;
  i int;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  values (v_owner, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'owner-demo@villabatu.test', now(), '{"full_name":"Owner Demo"}', now(), now())
  on conflict (id) do nothing;

  update public.profiles set role = 'owner', verified_at = now(), bank_account_name = 'Hadi Santoso',
    bank_account_verified = true where id = v_owner;

  select id into v_pkg from public.packages where name = 'Pengelola';
  insert into public.subscriptions (user_id, package_id, status, starts_at, ends_at)
  values (v_owner, v_pkg, 'trial', now(), now() + interval '60 days')
  on conflict (user_id) do nothing;

  for r in select * from (values
    ('Villa Pinus Panderman', 'villa-pinus-panderman', 'batu'::public.area, 'Oro-Oro Ombo', 'nightly'::public.rental_mode, 1500000, 1900000, null::int, null::int, 20, 5, 4, -7.8853, 112.5172),
    ('Villa Kebun Apel Bumiaji', 'villa-kebun-apel-bumiaji', 'bumiaji', 'Bulukerto', 'nightly', 2500000, 3200000, null, null, 30, 8, 5, -7.8394, 112.5446),
    ('Villa Kabut Songgoriti', 'villa-kabut-songgoriti', 'batu', 'Songgokerto', 'both', 1200000, 1500000, 250000, 3, 12, 3, 2, -7.8790, 112.5050),
    ('Villa Sawah Junrejo', 'villa-sawah-junrejo', 'junrejo', 'Tlekung', 'nightly', 900000, 1100000, null, null, 10, 3, 2, -7.9062, 112.5568),
    ('Villa Rombongan Coban Talun', 'villa-rombongan-coban-talun', 'bumiaji', 'Tulungrejo', 'nightly', 3500000, 4500000, null, null, 45, 12, 8, -7.8121, 112.5321),
    ('Villa Alun-Alun Mini', 'villa-alun-alun-mini', 'batu', 'Sisir', 'hourly', null, null, 300000, 4, 15, 2, 2, -7.8712, 112.5263)
  ) as t(name, slug, area, village, mode, wd, we, hr, minh, cap, bed, bath, lat, lng)
  loop
    v_id := null;
    insert into public.villas (owner_id, name, slug, area, village, address, latitude, longitude, description,
      rental_mode, price_weekday, price_weekend, price_hourly, min_hours, open_time, close_time,
      capacity, bedrooms, bathrooms, rules, status, approved_at, calendar_confirmed_at, relation)
    values (v_owner, r.name, r.slug, r.area, r.village, 'Desa ' || r.village || ', Kota Batu', r.lat, r.lng,
      r.name || ' cocok untuk keluarga dan rombongan. Udara sejuk khas Batu, halaman luas, dan dekat tempat wisata. Owner langsung, harga tanpa komisi.',
      r.mode, r.wd, r.we, r.hr, r.minh,
      case when r.mode <> 'nightly' then '08:00'::time end, case when r.mode <> 'nightly' then '22:00'::time end,
      r.cap, r.bed, r.bath,
      E'Check-in 14.00, check-out 12.00\nDilarang membawa minuman keras\nJam tenang setelah 22.00',
      'published', now(), now(), 'owner')
    on conflict (slug) do nothing
    returning id into v_id;

    if v_id is not null then
      insert into public.villa_contacts (villa_id, wa_number) values (v_id, '6285337835421');
      for i in 1..5 loop
        insert into public.villa_photos (villa_id, storage_path, sort_order, is_cover, alt_text)
        values (v_id, 'https://picsum.photos/seed/' || r.slug || '-' || i || '/1200/800', i, i = 1, r.name || ' foto ' || i);
      end loop;
      insert into public.villa_facilities (villa_id, facility_id)
      select v_id, f.id from public.facilities f
      where f.slug in ('wifi', 'parkir-mobil', 'air-panas', 'dapur')
         or (r.cap >= 20 and f.slug in ('kolam-renang', 'bbq', 'karaoke', 'parkir-bus'))
         or (r.area = 'bumiaji' and f.slug = 'view-gunung');
      insert into public.availability (villa_id, date, source)
      select v_id, d::date, 'other' from generate_series(current_date + 5, current_date + 7, interval '1 day') d;
      insert into public.special_prices (villa_id, start_date, end_date, price_nightly, label)
      select v_id, '2026-12-24', '2027-01-01', (coalesce(r.we, 0) * 1.3)::int, 'Nataru' where r.mode <> 'hourly';
    end if;
  end loop;
end $$;
