"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function confirmCalendar(villaId: string) {
  const { supabase } = await requireUser();
  await supabase.from("villas").update({ calendar_confirmed_at: new Date().toISOString() }).eq("id", villaId);
  revalidatePath("/owner");
  revalidatePath("/villa/[slug]", "page");
}

export async function setVillaActive(villaId: string, active: boolean) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("villas")
    .update({ status: active ? "published" : "inactive" })
    .eq("id", villaId)
    .select("id");
  revalidatePath("/owner");
  revalidatePath("/", "page");
  return error || !data?.length ? { error: "Gagal mengubah status villa." } : { ok: true };
}

/** Ajukan ulang villa yang ditolak (FR-05). */
export async function resubmitVilla(villaId: string): Promise<string> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("resubmit_villa", { p_villa: villaId });
  revalidatePath("/owner", "layout");
  revalidatePath("/admin", "layout");
  return error ? "Gagal mengajukan ulang. Muat ulang halaman lalu coba lagi." : "Villa diajukan ulang. Admin akan mengeceknya lagi.";
}

const STATUSES = ["new", "replied", "deal", "cancelled"];

export async function setRequestStatus(id: string, status: string): Promise<{ error?: string }> {
  const { supabase } = await requireUser();
  if (!STATUSES.includes(status)) return { error: "Status tidak valid." };
  const { error } = await supabase.rpc("set_request_status", { p_id: id, p_status: status });
  if (error) return { error: "Gagal mengubah status. Coba lagi." };
  revalidatePath("/owner", "layout");
  revalidatePath("/villa/[slug]", "page");
  return {};
}

const INVITE_ERR: Record<string, string> = {
  invalid_date: "Tanggal menginap harus dalam 180 hari terakhir.",
  invalid_guest: "Isi nama tamu (minimal 2 huruf).",
  not_live: "Villa ini belum tayang.",
  quota: "Batas link ulasan bulan ini sudah tercapai. Batasnya mengikuti jumlah form booking yang masuk, minimal 2 per bulan.",
};

export async function createReviewInvite(villaId: string, stayDate: string, guest: string): Promise<{ token?: string; error?: string }> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("create_review_invite", { p_villa: villaId, p_stay_date: stayDate || null, p_guest: guest });
  const res = data as { token?: string; error?: string } | null;
  if (error || !res?.token) return { error: INVITE_ERR[res?.error ?? ""] ?? "Gagal membuat link. Coba lagi." };
  revalidatePath("/owner/ulasan");
  return { token: res.token };
}

export async function replyReview(id: string, reply: string): Promise<{ error?: string }> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("reply_review", { p_id: id, p_reply: reply });
  if (error) return { error: "Balasan gagal disimpan. Isi 2 sampai 600 huruf." };
  revalidatePath("/owner/ulasan");
  revalidatePath("/villa/[slug]", "page");
  return {};
}
