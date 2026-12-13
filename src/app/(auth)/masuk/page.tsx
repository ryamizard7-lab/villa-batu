import type { Metadata } from "next";
import { AuthForm, AuthLink } from "@/components/auth-form";
import { SocialLogin } from "@/components/social-login";
import { signIn } from "../actions";
import { safeNext } from "@/lib/safe-next";
import { skipIfSignedIn } from "@/lib/auth";

export const metadata: Metadata = { title: "Masuk", robots: { index: false } };

const ERR: Record<string, string> = {
  link: "Tautan sudah kedaluwarsa atau tidak valid. Coba lagi.",
};

export default async function MasukPage({ searchParams }: PageProps<"/masuk">) {
  const sp = await searchParams;
  // Tanpa ?next=, tujuan setelah masuk mengikuti peran (admin/owner ke dashboard, turis ke beranda).
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined, "") || undefined;
  await skipIfSignedIn(next);
  const err = typeof sp.error === "string" ? ERR[sp.error] : undefined;

  return (
    <>
      <h1 className="text-2xl font-extrabold">Masuk</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Simpan villa favorit, atau kelola villamu kalau kamu owner.</p>
      {err && <p className="mb-4 rounded-xl bg-accent-50 p-3 text-sm text-accent-700">{err}</p>}
      <SocialLogin next={next} />
      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> atau pakai email <span className="h-px flex-1 bg-line" />
      </div>
      <AuthForm
        action={signIn}
        next={next}
        submitLabel="Masuk"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Kata sandi", type: "password", autoComplete: "current-password" },
        ]}
      />
      <div className="mt-6 flex justify-between text-sm">
        <AuthLink href="/lupa-sandi">Lupa kata sandi?</AuthLink>
        <AuthLink href={`/daftar${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Buat akun</AuthLink>
      </div>
    </>
  );
}
