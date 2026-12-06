import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { setPassword } from "../actions";

export const metadata: Metadata = { title: "Atur kata sandi", robots: { index: false } };

export default function AturSandiPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold">Buat kata sandi baru</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Minimal 8 karakter.</p>
      <AuthForm
        action={setPassword}
        submitLabel="Simpan"
        fields={[{ name: "password", label: "Kata sandi baru", type: "password", autoComplete: "new-password", minLength: 8 }]}
      />
    </>
  );
}
