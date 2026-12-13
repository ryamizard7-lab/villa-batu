"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

export type AuthState = { error?: string; info?: string } | undefined;

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Halaman awal sesuai peran; turis biasa kembali ke beranda. */
async function homeFor(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  return data?.role === "admin" ? "/admin" : data?.role === "owner" ? "/owner" : "/";
}

function translate(msg: string) {
  if (/invalid login credentials/i.test(msg)) return "Email atau kata sandi salah.";
  if (/email not confirmed/i.test(msg)) return "Email belum diverifikasi. Cek kotak masuk emailmu.";
  if (/already registered/i.test(msg)) return "Email sudah terdaftar. Silakan masuk.";
  if (/password should be at least/i.test(msg)) return "Kata sandi minimal 8 karakter.";
  if (/different from the old/i.test(msg)) return "Kata sandi baru harus berbeda dari yang lama.";
  if (/weak|pwned|compromised/i.test(msg)) return "Kata sandi terlalu mudah ditebak. Pakai yang lain.";
  if (/rate limit|too many/i.test(msg)) return "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.";
  return "Terjadi kesalahan. Coba lagi.";
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: translate(error.message) };
  redirect(safeNext(String(form.get("next") ?? ""), await homeFor(supabase, data.user.id)));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const fullName = String(form.get("full_name") ?? "").trim();
  if (password.length < 8) return { error: "Kata sandi minimal 8 karakter." };
  if (!form.get("agree")) return { error: "Setujui Syarat & Ketentuan dan Kebijakan Privasi." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(safeNext(String(form.get("next") ?? "")))}`,
    },
  });
  if (error) return { error: translate(error.message) };
  return { info: `Cek email ${email} lalu klik tautan verifikasi untuk mengaktifkan akun.` };
}

export async function sendReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=/atur-sandi`,
  });
  // Pesan sama baik email terdaftar atau tidak.
  return { info: "Bila email terdaftar, tautan atur ulang kata sandi sudah dikirim." };
}

export async function setPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Kata sandi minimal 8 karakter." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: translate(error.message) };
  // Keluarkan perangkat lain: reset sandi biasanya karena akun dicurigai dipakai orang.
  await supabase.auth.signOut({ scope: "others" });
  const { data } = await supabase.auth.getUser();
  redirect(data.user ? await homeFor(supabase, data.user.id) : "/masuk");
}

