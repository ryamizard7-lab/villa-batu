import type { Metadata } from "next";
import { BadgeCheck, CalendarCheck, ChartColumn, HandCoins } from "lucide-react";
import { ProsePage } from "@/components/prose-page";
import { publicClient } from "@/lib/supabase/public";
import { rupiah } from "@/lib/format";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Daftarkan villa",
  description: `Tampilkan villa Batu-mu di ${siteConfig.name}. Tamu langsung lewat WhatsApp, tanpa komisi.`,
};
export const revalidate = 300;

const perks = [
  [HandCoins, "Tanpa komisi", "Tamu menghubungimu langsung. Kamu hanya membayar langganan bulanan."],
  [CalendarCheck, "Kalender mudah", "Tandai tanggal terisi dari HP, atur harga khusus musim ramai."],
  [ChartColumn, "Dashboard statistik", "Lihat berapa orang melihat villamu dan berapa form booking yang masuk."],
  [BadgeCheck, "Badge terverifikasi", "Tamu lebih percaya karena villamu sudah dicek tim kami."],
] as const;

export default async function UntukOwnerPage() {
  const { data: packages } = await publicClient()
    .from("packages")
    .select("id, name, price_monthly, max_villas, max_photos, trial_days")
    .eq("is_active", true)
    .order("price_monthly");

  const waText = encodeURIComponent(`Halo admin ${siteConfig.name}, saya ingin mendaftarkan villa saya.`);

  return (
    <ProsePage title="Daftarkan villamu" lead={`Terima tamu langsung lewat WhatsApp tanpa potongan komisi. Trial gratis setelah villa disetujui.`}>
      <div className="grid gap-4 sm:grid-cols-2">
        {perks.map(([Icon, t, d]) => (
          <div key={t} className="rounded-card border border-line p-5">
            <Icon className="mb-3 h-7 w-7 text-brand-600" aria-hidden />
            <p className="font-bold">{t}</p>
            <p className="text-sm text-muted">{d}</p>
          </div>
        ))}
      </div>

      <h2 className="pt-4 text-2xl font-extrabold">Paket</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {(packages ?? []).map((p) => (
          <div key={p.id} className="rounded-card border border-line p-5">
            <p className="font-bold">{p.name}</p>
            <p className="mt-1 text-2xl font-extrabold">
              {rupiah(p.price_monthly)}
              <span className="text-sm font-normal text-muted"> /bulan</span>
            </p>
            <ul className="mt-3 space-y-1 text-sm text-muted">
              <li>Maks. {p.max_villas} villa</li>
              <li>Maks. {p.max_photos} foto per villa</li>
              <li>Trial {p.trial_days} hari</li>
            </ul>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-brand-700 p-8 text-white">
        <h2 className="text-2xl font-extrabold">Pendaftaran dibantu tim kami</h2>
        <p className="mt-2 text-brand-100">
          Selama beta, tim kami datang ke villamu untuk mengecek dokumen dan memotret villa, lalu membuatkan akun.
          Kamu cukup mengisi kalender dari HP.
        </p>
        <a
          href={`https://wa.me/${siteConfig.adminWhatsapp}?text=${waText}`}
          target="_blank"
          rel="noopener"
          className="mt-5 inline-block rounded-full bg-accent-400 px-6 py-3 font-bold text-ink hover:bg-accent-300"
        >
          Hubungi admin via WhatsApp
        </a>
      </div>
    </ProsePage>
  );
}
