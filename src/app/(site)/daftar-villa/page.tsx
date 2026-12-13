import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listFacilities } from "@/lib/villas";
import { RegistrationSteps } from "@/components/registration-steps";
import { SocialLogin } from "@/components/social-login";
import { RegistrationWizard } from "./wizard";

export const metadata: Metadata = {
  title: "Daftarkan villa",
  description: "Daftarkan villa Kota Batu-mu langkah demi langkah. Gratis trial setelah disetujui.",
};

export default async function DaftarVillaPage() {
  const { supabase, user } = await getSession();

  if (!user) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Daftarkan villamu</h1>
        <p className="mt-2 max-w-2xl text-muted">5 langkah mudah, bisa dari HP. Mulai dengan membuat akun dulu ya.</p>
        <div className="mt-6">
          <RegistrationSteps />
        </div>
        <div className="mx-auto mt-8 max-w-md rounded-3xl border border-line p-6 shadow-card">
          <h2 className="text-lg font-bold">Langkah 1: buat akun atau masuk</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Setelah masuk, kamu langsung lanjut ke formulir pendaftaran villa.</p>
          <SocialLogin next="/daftar-villa" verb="Lanjut" />
          <div className="my-4 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> atau pakai email <span className="h-px flex-1 bg-line" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link href="/daftar?next=/daftar-villa" className="rounded-full bg-brand-600 py-3 text-center font-semibold text-white hover:bg-brand-700">Buat akun</Link>
            <Link href="/masuk?next=/daftar-villa" className="rounded-full border border-ink py-3 text-center font-semibold hover:bg-surface">Masuk</Link>
          </div>
        </div>
      </div>
    );
  }

  const [facilities, { data: packages }, { data: mine }, { data: sub }] = await Promise.all([
    listFacilities(),
    supabase.from("packages").select("id, name, price_monthly, max_villas, max_photos, trial_days").eq("is_active", true).order("price_monthly"),
    supabase.from("villas").select("id, name, status").eq("owner_id", user.id),
    supabase.from("subscriptions").select("status, packages(name, max_villas)").eq("user_id", user.id).maybeSingle(),
  ]);

  // Cegah owner mengisi formulir panjang yang pasti ditolak.
  const waiting = (mine ?? []).find((v) => v.status === "submitted");
  const pkg = sub?.packages as unknown as { name: string; max_villas: number } | null;
  const full = !waiting && pkg && (mine ?? []).filter((v) => v.status !== "rejected").length >= pkg.max_villas;
  if (waiting || full) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center sm:px-6">
        <h1 className="text-2xl font-extrabold tracking-tight">{waiting ? "Pengajuanmu sedang dicek" : "Jumlah villa di paketmu sudah penuh"}</h1>
        <p className="mt-2 text-muted">
          {waiting
            ? `${waiting.name} masih menunggu ACC. Villa berikutnya bisa didaftarkan setelah itu selesai.`
            : `Paket ${pkg!.name} memuat maksimal ${pkg!.max_villas} villa. Hubungi admin untuk ganti paket.`}
        </p>
        <Link href={waiting ? `/owner/villa/${waiting.id}` : "/owner"} className="mt-6 inline-block rounded-full bg-brand-600 px-6 py-3 font-semibold text-white">
          {waiting ? "Lengkapi data & foto" : "Ke dashboard"}
        </Link>
      </div>
    );
  }

  return (
    <div className="px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto mb-6 max-w-2xl">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Daftarkan villamu</h1>
        <p className="mt-1 text-muted">Isi langkah demi langkah. Data bisa diubah lagi dari dashboard sebelum di-ACC.</p>
      </div>
      <RegistrationWizard facilities={facilities} userId={user.id} packages={sub && sub.status !== "pending" ? [] : (packages ?? [])} />
    </div>
  );
}
