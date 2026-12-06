import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm, AuthLink } from "@/components/auth-form";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Buat akun", robots: { index: false } };

export default function DaftarPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold">Buat akun owner</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Setelah akun aktif, tim kami membantu mendaftarkan villamu.
      </p>
      <AuthForm
        action={signUp}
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
        Sudah punya akun? <AuthLink href="/masuk">Masuk</AuthLink>
      </p>
    </>
  );
}
