import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone_wa: string | null;
  role: "user" | "owner" | "admin";
  verified_at: string | null;
  bank_account_name: string | null;
  bank_account_verified: boolean;
};

export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone_wa, role, verified_at, bank_account_name, bank_account_verified")
    .eq("id", data.user.id)
    .single<Profile>();
  return { supabase, user: data.user, profile };
});

/** Halaman awal sesuai peran; turis biasa kembali ke beranda. */
export async function homeFor(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  return data?.role === "admin" ? "/admin" : data?.role === "owner" ? "/owner" : "/";
}

/** Untuk halaman masuk/daftar: orang yang sudah masuk tidak perlu melihat formulirnya lagi. */
export async function skipIfSignedIn(next: string | undefined) {
  const { user, profile } = await getSession();
  if (user && profile) redirect(next ?? (profile.role === "admin" ? "/admin" : profile.role === "owner" ? "/owner" : "/"));
}

export async function requireUser(next = "/owner") {
  const s = await getSession();
  if (!s.user || !s.profile) redirect(`/masuk?next=${encodeURIComponent(next)}`);
  return s as typeof s & { user: NonNullable<typeof s.user>; profile: Profile };
}

export async function requireAdmin() {
  const s = await requireUser("/admin");
  if (s.profile.role !== "admin") redirect("/owner");
  return s;
}
