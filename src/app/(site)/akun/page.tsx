import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Heart, LayoutDashboard, LogOut, Shield } from "lucide-react";
import { AuthForm } from "@/components/auth-form";
import { requireUser } from "@/lib/auth";
import { siteConfig } from "@/config/site";
import { changePassword } from "../../(auth)/actions";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Akun", robots: { index: false } };

export default async function AkunPage() {
  const { profile } = await requireUser("/akun");
  const box = "rounded-3xl border border-line p-5 sm:p-6";
  const links = [
    { href: "/favorit", label: "Villa favorit", icon: Heart },
    profile.role === "admin"
      ? { href: "/admin", label: "Dashboard admin", icon: Shield }
      : { href: "/owner", label: profile.role === "user" ? "Daftarkan & kelola villa" : "Dashboard owner", icon: LayoutDashboard },
  ];
  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Akun</h1>
      <nav className="overflow-hidden rounded-3xl border border-line" aria-label="Menu akun">
        <ul className="divide-y divide-line text-sm font-semibold">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex items-center gap-3 px-5 py-4 hover:bg-surface sm:px-6">
                <l.icon className="h-5 w-5 text-brand-600" aria-hidden /> {l.label}
                <ChevronRight className="ml-auto h-4 w-4 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
          <li>
            <form action="/auth/keluar" method="post">
              <button className="flex w-full items-center gap-3 px-5 py-4 hover:bg-surface sm:px-6">
                <LogOut className="h-5 w-5 text-muted" aria-hidden /> Keluar
              </button>
            </form>
          </li>
        </ul>
      </nav>
      <section className={box}>
        <h2 className="mb-4 text-lg font-bold">Profil</h2>
        <ProfileForm name={profile.full_name ?? ""} wa={(profile.phone_wa ?? "").replace(/^62/, "0")} email={profile.email ?? ""} />
      </section>
      <section className={box}>
        <h2 className="text-lg font-bold">Kata sandi</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Perangkat lain akan otomatis keluar setelah sandi diganti. Kalau kamu masuk dengan Google, isi ini hanya bila ingin bisa masuk dengan email juga.</p>
        <AuthForm action={changePassword} submitLabel="Ganti kata sandi" fields={[{ name: "password", label: "Kata sandi baru", type: "password", autoComplete: "new-password", minLength: 8 }]} />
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
