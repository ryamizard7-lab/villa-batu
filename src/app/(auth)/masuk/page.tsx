import type { Metadata } from "next";
import { AuthForm, AuthLink } from "@/components/auth-form";
import { signIn, signInWithGoogle } from "../actions";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Masuk", robots: { index: false } };

const ERR: Record<string, string> = {
  link: "Tautan sudah kedaluwarsa atau tidak valid. Coba lagi.",
  google: "Login Google belum bisa dipakai. Gunakan email dan kata sandi.",
};

export default async function MasukPage({ searchParams }: PageProps<"/masuk">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined);
  const err = typeof sp.error === "string" ? ERR[sp.error] : undefined;
  const googleOn = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "on";

  return (
    <>
      <h1 className="text-2xl font-extrabold">Masuk</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Untuk owner villa dan admin. Turis tidak perlu akun.</p>
      {err && <p className="mb-4 rounded-xl bg-accent-50 p-3 text-sm text-accent-700">{err}</p>}
      {googleOn && (
        <>
          <form action={signInWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <button type="submit" className="w-full rounded-full border border-line py-3 font-semibold hover:bg-surface">
              Masuk dengan Google
            </button>
          </form>
          <p className="my-4 text-center text-xs text-muted">atau</p>
        </>
      )}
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
        <AuthLink href="/daftar">Buat akun</AuthLink>
      </div>
    </>
  );
}
