import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { requireUser } from "@/lib/auth";
import { siteConfig } from "@/config/site";
import { setPassword } from "../../(auth)/actions";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Akun", robots: { index: false } };

export default async function AkunPage() {
  const { profile } = await requireUser("/akun");
  const box = "rounded-3xl border border-line p-5 sm:p-6";
  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Akun</h1>
      <section className={box}>
        <h2 className="mb-4 text-lg font-bold">Profil</h2>
        <ProfileForm name={profile.full_name ?? ""} wa={profile.phone_wa ?? ""} email={profile.email ?? ""} />
      </section>
      <section className={box}>
        <h2 className="text-lg font-bold">Kata sandi</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Perangkat lain akan otomatis keluar setelah sandi diganti. Kalau kamu masuk dengan Google, isi ini hanya bila ingin bisa masuk dengan email juga.</p>
        <AuthForm action={setPassword} submitLabel="Ganti kata sandi" fields={[{ name: "password", label: "Kata sandi baru", type: "password", autoComplete: "new-password", minLength: 8 }]} />
      </section>
      <section className={box}>
        <h2 className="text-lg font-bold">Hapus akun</h2>
        <p className="mt-1 text-sm text-muted">
          Kirim permintaan dari email akunmu ke <a className="text-brand-700 underline" href={`mailto:${siteConfig.contactEmail}?subject=Hapus%20akun`}>{siteConfig.contactEmail}</a>. Data pribadimu dihapus sesuai <Link href="/privasi" className="text-brand-700 underline">Kebijakan Privasi</Link>.
        </p>
      </section>
    </div>
  );
}
