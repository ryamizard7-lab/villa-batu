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
  const { user } = await getSession();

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

  const facilities = await listFacilities();
  return (
    <div className="px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto mb-6 max-w-2xl">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Daftarkan villamu</h1>
        <p className="mt-1 text-muted">Isi langkah demi langkah. Data bisa diubah lagi dari dashboard sebelum di-ACC.</p>
      </div>
      <RegistrationWizard facilities={facilities} userId={user.id} />
    </div>
  );
}
