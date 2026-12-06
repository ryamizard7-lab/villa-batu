import type { Metadata } from "next";
import { AuthForm, AuthLink } from "@/components/auth-form";
import { sendReset } from "../actions";

export const metadata: Metadata = { title: "Lupa kata sandi", robots: { index: false } };

export default function LupaSandiPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold">Lupa kata sandi</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Kami kirim tautan untuk membuat kata sandi baru.</p>
      <AuthForm action={sendReset} submitLabel="Kirim tautan" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} />
      <p className="mt-6 text-sm">
        <AuthLink href="/masuk">Kembali ke halaman masuk</AuthLink>
      </p>
    </>
  );
}
