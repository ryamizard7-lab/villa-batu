# infovillabatu web

Direktori villa Kota Batu: turis menemukan villa lalu chat langsung ke owner lewat WhatsApp. Acuan: PRD v2.2.

## Stack
Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres + RLS, Auth, Storage) · Vercel.

## Jalankan lokal
1. `npm install`
2. Salin `.env.example` ke `.env.local` dan isi URL + key Supabase.
3. Terapkan `supabase/migrations/*.sql` lalu `supabase/seed.sql` ke proyek Supabase.
4. `npm run dev` lalu buka http://localhost:3000

## Struktur
- `src/config/site.ts` nama situs, WA admin, daftar area (ganti di sini bila domain berubah)
- `src/lib/supabase/*` klien Supabase (browser, server, proxy)
- `supabase/migrations` skema database + kebijakan RLS
