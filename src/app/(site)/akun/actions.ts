"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { normalizeWa } from "@/lib/wa";

export async function saveProfile(name: string, wa: string): Promise<{ ok?: string; error?: string }> {
  const { supabase, profile } = await requireUser("/akun");
  const full_name = name.trim().slice(0, 80);
  if (full_name.length < 2) return { error: "Isi nama lengkap." };
  const phone_wa = wa.trim() ? normalizeWa(wa) : null;
  if (wa.trim() && !phone_wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890." };
  const { error } = await supabase.from("profiles").update({ full_name, phone_wa }).eq("id", profile.id);
  if (error) return { error: "Gagal menyimpan. Coba lagi." };
  revalidatePath("/", "layout");
  return { ok: "Profil tersimpan." };
}
