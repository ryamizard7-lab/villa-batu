import Link from "next/link";
import { BadgeCheck, HandCoins, MessageCircle, ShieldCheck } from "lucide-react";
import { SearchBar } from "@/components/search-bar";
import { VillaCard } from "@/components/villa-card";
import { listVillas } from "@/lib/villas";
import { siteConfig } from "@/config/site";

export const revalidate = 60;

const perks = [
  {
    icon: HandCoins,
    title: "Harga langsung dari owner",
    body: "Tanpa markup dan tanpa komisi. Harga yang kamu lihat adalah harga dari pemilik villa.",
  },
  {
    icon: BadgeCheck,
    title: "Owner terverifikasi",
    body: "Tim kami mengecek KTP, bukti kepemilikan, dan lokasi villa sebelum villa tayang.",
  },
  {
    icon: MessageCircle,
    title: "Chat langsung via WhatsApp",
    body: "Pilih tanggal, isi form singkat, lalu WhatsApp owner terbuka dengan pesan siap kirim.",
  },
];

const areas = [
  { value: "batu", title: "Kec. Batu", desc: "Dekat Alun-alun, Jatim Park, dan Museum Angkut" },
  { value: "bumiaji", title: "Kec. Bumiaji", desc: "Kebun apel, view gunung, Coban Talun" },
  { value: "junrejo", title: "Kec. Junrejo", desc: "Lebih tenang, dekat perbatasan Malang" },
];

export default async function HomePage() {
  const villas = (await listVillas()).slice(0, 8);

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-white">
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-12 sm:px-6 md:pb-20 md:pt-20">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm">
            <ShieldCheck className="h-4 w-4" aria-hidden /> Khusus villa Kota Batu · tanpa agen
          </p>
          <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-ink md:text-6xl">
            Villa sejuk di Batu, <span className="text-brand-600">langsung dari owner.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted">
            Cari villa untuk keluarga atau rombongan, cek tanggal kosong, lalu chat owner lewat WhatsApp. Tanpa
            komisi, tanpa perantara.
          </p>
          <div className="mt-8">
            <SearchBar />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Villa pilihan</h2>
            <p className="text-muted">Villa tayang dengan owner terverifikasi.</p>
          </div>
          <Link href="/villa" className="shrink-0 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
            Lihat semua
          </Link>
        </div>
        {villas.length ? (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {villas.map((v, i) => (
              <VillaCard key={v.id} villa={v} priority={i < 4} />
            ))}
          </div>
        ) : (
          <p className="rounded-card bg-surface p-8 text-center text-muted">Villa pertama sedang disiapkan. Cek lagi sebentar ya.</p>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {perks.map((p) => (
            <div key={p.title} className="rounded-card border border-line p-6">
              <p.icon className="mb-4 h-8 w-8 text-brand-600" aria-hidden />
              <h3 className="mb-1 text-lg font-bold">{p.title}</h3>
              <p className="text-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="mb-6 text-2xl font-extrabold tracking-tight">Jelajahi per area</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {areas.map((a) => (
            <Link
              key={a.value}
              href={`/villa?area=${a.value}`}
              className="rounded-card bg-brand-700 p-6 text-white transition hover:bg-brand-800"
            >
              <h3 className="text-xl font-bold">{a.title}</h3>
              <p className="mt-1 text-brand-100">{a.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-accent-100 p-8 md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">Punya villa di Batu?</h2>
            <p className="mt-2 max-w-xl text-ink/80">
              Tampilkan villamu di {siteConfig.name}, terima tamu langsung lewat WhatsApp tanpa potongan komisi. Gratis
              trial 7 hari.
            </p>
          </div>
          <Link
            href="/untuk-owner"
            className="rounded-full bg-ink px-6 py-3.5 font-semibold text-white transition hover:bg-black"
          >
            Daftarkan villa
          </Link>
        </div>
      </section>
    </>
  );
}
