-- Data awal. Nilai paket adalah USULAN PRD (Rp99rb/199rb/399rb); admin bisa ubah di panel.
insert into public.packages (name, price_monthly, max_villas, max_photos, trial_days, display_priority) values
  ('Dasar',     99000, 1, 10, 7, 0),
  ('Unggulan', 199000, 2, 20, 7, 10),
  ('Pengelola',399000, 5, 30, 7, 20);

-- Daftar fasilitas final masih menunggu keputusan Kucrut + Naufal (PRD bagian 8).
insert into public.facilities (slug, name, icon, sort_order) values
  ('kolam-renang', 'Kolam renang', 'waves', 1),
  ('kolam-air-hangat', 'Kolam air hangat', 'thermometer-sun', 2),
  ('bbq', 'Alat BBQ', 'flame', 3),
  ('karaoke', 'Karaoke', 'mic-vocal', 4),
  ('wifi', 'Wi-Fi', 'wifi', 5),
  ('dapur', 'Dapur lengkap', 'cooking-pot', 6),
  ('air-panas', 'Air panas', 'shower-head', 7),
  ('parkir-mobil', 'Parkir mobil', 'car', 8),
  ('parkir-bus', 'Parkir bus/elf', 'bus', 9),
  ('view-gunung', 'View gunung', 'mountain', 10),
  ('taman', 'Taman/halaman', 'trees', 11),
  ('ruang-meeting', 'Ruang pertemuan', 'presentation', 12),
  ('tv', 'TV', 'tv', 13),
  ('dekat-wisata', 'Dekat Jatim Park/Alun-alun', 'map-pin', 14);
