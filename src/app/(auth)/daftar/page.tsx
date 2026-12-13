import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm, AuthLink } from "@/components/auth-form";
import { SocialLogin } from "@/components/social-login";
import { signUp } from "../actions";
import { safeNext } from "@/lib/safe-next";
import { skipIfSignedIn } from "@/lib/auth";

export const metadata: Metadata = { title: "Buat akun", robots: { index: false } };

export default async function DaftarPage({ searchParams }: PageProps<"/daftar">) {
  const sp = await searchParams;
  // Tanpa ?next=, tujuan setelah masuk mengikuti peran (admin/owner ke dashboard, turis ke beranda).
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined, "") || undefined;
  await skipIfSignedIn(next);

  return (
    <>
      <h1 className="text-2xl font-extrabold">Buat akun</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Satu akun untuk menyimpan villa favorit dan mendaftarkan villamu.</p>
      <SocialLogin next={next} verb="Daftar" />
      <p className="mt-2 text-center text-xs text-muted">
        Dengan mendaftar, kamu setuju dengan <Link href="/syarat" className="underline" target="_blank">S&K</Link> dan{" "}
        <Link href="/privasi" className="underline" target="_blank">Kebijakan Privasi</Link>.
      </p>
      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> atau pakai email <span className="h-px flex-1 bg-line" />
      </div>
      <AuthForm
        action={signUp}
        next={next}
        submitLabel="Buat akun"
        fields={[
          { name: "full_name", label: "Nama lengkap", autoComplete: "name" },
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Kata sandi (min. 8 karakter)", type: "password", autoComplete: "new-password", minLength: 8 },
        ]}
        extra={
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="agree" required className="mt-1 h-4 w-4" />
            <span>
              Saya setuju dengan <Link href="/syarat" className="underline" target="_blank">Syarat & Ketentuan</Link> dan{" "}
              <Link href="/privasi" className="underline" target="_blank">Kebijakan Privasi</Link>.
            </span>
          </label>
        }
      />
      <p className="mt-6 text-sm">
        Sudah punya akun? <AuthLink href={`/masuk${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Masuk</AuthLink>
      </p>
    </>
  );
}
