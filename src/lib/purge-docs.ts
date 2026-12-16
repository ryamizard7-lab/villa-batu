import "server-only";
import type { createClient } from "./supabase/server";

/** Hapus KTP (dan selfie lama) 30 hari setelah owner terverifikasi (FR-15, Kebijakan Privasi). */
export async function purgeOldIdentityDocs(supabase: Awaited<ReturnType<typeof createClient>>) {
  const limit = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data } = await supabase
    .from("verification_documents")
    .select("id, storage_path, villas!inner(approved_at)")
    .in("type", ["ktp", "selfie_ktp"])
    .is("deleted_at", null)
    .lt("villas.approved_at", limit)
    .limit(100);
  const rows = (data ?? []).filter((d) => d.storage_path);
  if (!rows.length) return;
  const { error } = await supabase.storage.from("verification-docs").remove(rows.map((d) => d.storage_path!));
  if (error) return; // dicoba lagi saat panel admin dibuka berikutnya
  await supabase.from("verification_documents").update({ deleted_at: new Date().toISOString() }).in("id", rows.map((d) => d.id));
}
