import Link from "next/link";
import { Suspense } from "react";
import { BadgeCheck, ChevronRight, HandCoins, MessageCircle, ShieldCheck } from "lucide-react";
import { SearchBar } from "@/components/search-bar";
import { VillaRail } from "@/components/villa-card";
import { AreaMapLazy } from "@/components/home/area-map-lazy";
import { listVillas } from "@/lib/villas";
import { rupiahShort, startingPrice } from "@/lib/format";
import { siteConfig } from "@/config/site";
import { AREA_ZONES, ATTRACTIONS } from "@/config/map";

export const revalidate = 60;

const perks = [
  { icon: HandCoins, title: "Harga langsung dari owner", body: "Tanpa markup dan tanpa komisi. Harga yang kamu lihat adalah harga dari pemilik villa." },
  { icon: BadgeCheck, title: "Owner terverifikasi", body: "Tim kami mengecek KTP, bukti kepemilikan, dan lokasi villa sebelum villa tayang." },
  { icon: MessageCircle, title: "Chat langsung via WhatsApp", body: "Pilih tanggal, isi form singkat, lalu WhatsApp owner terbuka dengan pesan siap kirim." },
];

export default async function HomePage() {
  const villas = await listVillas();
  const rails = [
    { title: "Villa pilihan", href: "/villa", items: villas.slice(0, 10) },
    ...siteConfig.areas.map((a) => ({
      title: `Villa di ${a.label}`,
      href: `/villa?area=${a.value}`,
      items: villas.filter((v) => v.area === a.value).slice(0, 10),
    })),
    { title: "Muat rombongan 20+ orang", href: "/villa?tamu=20", items: villas.filter((v) => v.capacity >= 20).slice(0, 10) },
  ].filter((r) => r.items.length > 0);

  const mapVillas = villas
    .filter((v) => v.latitude != null && v.longitude != null)
    .map((v) => ({ slug: v.slug, name: v.name, lat: v.latitude!, lng: v.longitude!, price: rupiahShort(startingPrice(v).amount) }));

  return (
    <>
      <section className="bg-gradient-to-b from-brand-50 to-white">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6 md:pb-14 md:pt-16">
          <p className="mb-3 hidden items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm sm:inline-flex">
            <ShieldCheck className="h-4 w-4" aria-hidden /> Khusus villa Kota Batu · tanpa agen
          </p>
          <h1 className="max-w-3xl text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl md:text-6xl">
            Villa sejuk di Batu, <span className="text-brand-600">langsung dari owner.</span>
          </h1>
          <p className="mt-2 hidden max-w-2xl text-lg text-muted sm:block md:mt-4">
            Cari villa untuk keluarga atau rombongan, cek tanggal kosong, lalu chat owner lewat WhatsApp. Tanpa komisi, tanpa perantara.
          </p>
          <div className="mt-5 md:mt-8">
            <Suspense>
              <SearchBar />
            </Suspense>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-9 px-4 py-6 sm:px-6 md:space-y-12 md:py-10">
        {rails.length ? (
          rails.map((r, i) => (
            <section key={r.title}>
              <Link href={r.href} className="group mb-3 inline-flex items-center gap-1">
                <h2 className="text-lg font-bold tracking-tight sm:text-xl">{r.title}</h2>
                <ChevronRight className="h-5 w-5 transition group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <VillaRail villas={r.items} priorityCount={i === 0 ? 3 : 0} />
            </section>
          ))
        ) : (
          <p className="rounded-card bg-surface p-8 text-center text-muted">Villa pertama sedang disiapkan. Cek lagi sebentar ya.</p>
        )}
      </div>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
        <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Peta area & wisata terdekat</h2>
        <p className="mb-4 text-sm text-muted sm:text-base">
          Kota Batu terbagi 3 kecamatan dan 24 desa/kelurahan. Geser dan zoom peta seperti Google Maps (Ctrl + scroll di laptop, dua jari di HP). Klik wilayah untuk melihat villa di sana, atau klik tempat wisata untuk mencari villa di dekatnya.
        </p>
        <AreaMapLazy villas={mapVillas} />
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {AREA_ZONES.map((z) => {
            const near = ATTRACTIONS.filter((a) => Math.hypot(a.pos[0] - z.center[0], a.pos[1] - z.center[1]) < 0.035).slice(0, 3);
            return (
              <Link key={z.value} href={`/villa?area=${z.value}`} className="rounded-2xl border border-line p-4 transition hover:shadow-card">
                <h3 className="font-bold">{z.label}</h3>
                <p className="text-sm text-muted">{z.desc}</p>
                {near.length > 0 && (
                  <p className="mt-2 text-xs text-ink/70">Dekat: {near.map((a) => a.name).join(", ")}</p>
                )}
                <p className="mt-2 text-sm font-semibold text-brand-700">
                  {villas.filter((v) => v.area === z.value).length} villa →
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
        <div className="grid gap-4 md:grid-cols-3 md:gap-6">
          {perks.map((p) => (
            <div key={p.title} className="flex gap-4 rounded-card border border-line p-5 md:block md:p-6">
              <p.icon className="h-8 w-8 shrink-0 text-brand-600 md:mb-4" aria-hidden />
              <div>
                <h3 className="mb-1 font-bold md:text-lg">{p.title}</h3>
                <p className="text-sm text-muted md:text-base">{p.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12 pt-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-accent-100 p-6 md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">Punya villa di Batu?</h2>
            <p className="mt-2 max-w-xl text-ink/80">
              Tampilkan villamu di {siteConfig.name}, terima tamu langsung lewat WhatsApp tanpa potongan komisi. Gratis trial 7 hari.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/daftar-villa" className="rounded-full bg-ink px-6 py-3.5 font-semibold text-white transition hover:bg-black">
              Daftarkan villa sekarang
            </Link>
            <Link href="/untuk-owner#cara-daftar" className="rounded-full border border-ink px-6 py-3.5 font-semibold transition hover:bg-white/60">
              Lihat caranya
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
