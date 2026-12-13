"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { normalizeWa } from "@/lib/wa";

type Db = Awaited<ReturnType<typeof requireAdmin>>["supabase"];

const str = (v: FormDataEntryValue | null) => String(v ?? "").trim() || null;
const int = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").trim());
  return String(v ?? "").trim() && Number.isFinite(n) ? Math.round(n) : null;
};

/** Kembali ke halaman asal dengan pesan singkat. */
function back(path: string, pesan: string): never {
  revalidatePath("/", "layout");
  redirect(`${path}?pesan=${encodeURIComponent(pesan)}`);
}

async function log(db: Db, adminId: string, action: string, table: string, id: string, oldV?: unknown, newV?: unknown) {
  await db.from("admin_activity_log").insert({
    admin_id: adminId,
    action,
    target_table: table,
    target_id: id,
    old_value: oldV ?? null,
    new_value: newV ?? null,
  });
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
}

// ---------------------------------------------------------------- ACC (FR-10)

const CHECKS = ["ktp_selfie_match", "name_matches_ownership", "call_or_visit", "photos_lens_ok", "maps_match", "bank_name_recorded"] as const;

export async function saveChecklist(villaId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const row = Object.fromEntries(CHECKS.map((k) => [k, form.get(k) === "on"]));
  const { error } = await supabase
    .from("approval_checklists")
    .upsert({ villa_id: villaId, ...row, checked_by: user.id, updated_at: new Date().toISOString() });
  back("/admin/acc", error ? "Gagal menyimpan checklist." : "Checklist tersimpan.");
}

/** Semua syarat dicek di database (approve_villa): checklist, foto, WA, titik peta, rekening, duplikat, paket. */
export async function approveVilla(villaId: string, form: FormData) {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("approve_villa", {
    p_villa: villaId,
    p_package: str(form.get("package_id")),
    p_distinct: form.get("distinct") === "on",
  });
  if (error) back("/admin/acc", "Belum bisa di-ACC: " + error.message);
  back("/admin/acc", data === "live" ? "Villa di-ACC dan tayang." : "Villa di-ACC, tapi langganan owner sudah habis. Villa tampil setelah langganan diperpanjang.");
}

/** Data yang dicocokkan admin saat verifikasi: nama rekening dan NIB. */
export async function saveVerification(villaId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const from = form.get("from") === "villa" ? "/admin/villa" : "/admin/acc";
  const { data: v } = await supabase.from("villas").select("owner_id, nib_number, nib_verified_at").eq("id", villaId).single();
  if (!v) back(from, "Villa tidak ditemukan.");
  const bank = str(form.get("bank_account_name"))?.slice(0, 80) ?? null;
  const nib = str(form.get("nib_number"))?.slice(0, 40) ?? null;
  const ok = form.get("nib_ok") === "on" && !!nib;
  const a = await supabase.from("profiles").update({ bank_account_name: bank }).eq("id", v.owner_id);
  const b = await supabase.from("villas").update({ nib_number: nib, nib_verified_at: ok ? (nib === v.nib_number && v.nib_verified_at) || new Date().toISOString() : null }).eq("id", villaId);
  if (!a.error && !b.error) await log(supabase, user.id, "verifikasi_data", "villas", villaId, null, { bank, nib_ok: ok });
  back(from, a.error || b.error ? "Gagal menyimpan." : "Data verifikasi tersimpan.");
}

const hash = (v: string) => createHash("sha256").update(v).digest("hex");

/** Blokir NIK, email, dan WA owner sekaligus, lalu turunkan semua villanya (FR-15). */
export async function blockOwner(villaId: string, from: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const path = from === "laporan" ? "/admin/laporan" : "/admin/acc";
  const { data: v } = await supabase.from("villas").select("owner_id, profiles!villas_owner_id_fkey(nik, email, phone_wa, role)").eq("id", villaId).single();
  if (!v) back(path, "Villa tidak ditemukan.");
  const p = v.profiles as unknown as { nik: string | null; email: string | null; phone_wa: string | null; role: string };
  if (p.role === "admin") back(path, "Akun admin tidak bisa diblokir.");
  const { data: villas } = await supabase.from("villas").select("id, villa_contacts(wa_number)").eq("owner_id", v.owner_id);
  const was = new Set<string>();
  if (normalizeWa(p.phone_wa)) was.add(normalizeWa(p.phone_wa)!);
  for (const x of villas ?? []) for (const c of [x.villa_contacts].flat() as ({ wa_number: string } | null)[]) if (c) was.add(c.wa_number);
  const reason = str(form.get("reason")) ?? "Terindikasi penipuan";
  const rows = [
    ...(p.nik ? [{ type: "nik", value_hash: hash(p.nik) }] : []),
    ...(p.email ? [{ type: "email", value_hash: hash(p.email.toLowerCase()) }] : []),
    ...[...was].map((w) => ({ type: "wa", value_hash: hash(w) })),
  ].map((r) => ({ ...r, reason, created_by: user.id }));
  for (const r of rows) {
    const { error } = await supabase.from("blocklist").insert(r);
    if (error && error.code !== "23505") back(path, "Gagal memblokir. Coba lagi.");
  }
  const { error } = await supabase.from("villas").update({ status: "rejected", rejection_reason: "Pengajuan tidak bisa diproses. Hubungi admin." }).eq("owner_id", v.owner_id);
  await log(supabase, user.id, "blokir_owner", "profiles", v.owner_id, null, { reason });
  back(path, error ? "Data diblokir, tapi villa gagal diturunkan." : "Owner diblokir dan semua villanya diturunkan.");
}

export async function rejectVilla(villaId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const reason = str(form.get("reason"));
  if (!reason) back("/admin/acc", "Alasan penolakan wajib diisi.");
  const { error } = await supabase.from("villas").update({ status: "rejected", rejection_reason: reason }).eq("id", villaId);
  if (!error) await log(supabase, user.id, "tolak_villa", "villas", villaId, null, { reason });
  back("/admin/acc", error ? "Gagal menolak." : "Villa ditolak, alasan terlihat di dashboard owner.");
}

// ---------------------------------------------------- Buat villa atas nama owner

export async function createVillaForOwner(form: FormData) {
  const { supabase, user } = await requireAdmin();
  const email = str(form.get("email"))?.toLowerCase();
  const name = str(form.get("name"));
  const area = str(form.get("area"));
  const mode = str(form.get("rental_mode")) ?? "nightly";
  const capacity = int(form.get("capacity"));
  const wa = normalizeWa(str(form.get("wa_number")));
  if (!email || !name || !area || !capacity) back("/admin/villa/baru", "Email owner, nama, area, dan kapasitas wajib diisi.");
  if (!wa) back("/admin/villa/baru", "Nomor WA tidak valid.");

  const weekday = int(form.get("price_weekday"));
  const hourly = int(form.get("price_hourly"));
  if (!["nightly", "hourly", "both"].includes(mode)) back("/admin/villa/baru", "Cara sewa tidak valid.");
  if ((mode !== "hourly" && !weekday) || (mode !== "nightly" && !hourly)) back("/admin/villa/baru", "Isi harga sesuai cara sewanya.");

  const { data: owner } = await supabase.from("profiles").select("id, bank_account_name, subscriptions(packages(name, max_villas))").eq("email", email).maybeSingle();
  if (!owner) back("/admin/villa/baru", "Email belum terdaftar. Minta owner daftar dulu di /daftar.");

  const pk = ([owner.subscriptions].flat()[0] as unknown as { packages: { name: string; max_villas: number } } | undefined)?.packages;
  const { count } = await supabase.from("villas").select("id", { count: "exact", head: true }).eq("owner_id", owner.id).neq("status", "rejected");
  if (pk && (count ?? 0) >= pk.max_villas) back("/admin/villa/baru", `Paket ${pk.name} milik owner ini sudah penuh (${pk.max_villas} villa). Ganti paketnya dulu.`);

  let slug = slugify(name) || "villa";
  const { data: clash } = await supabase.from("villas").select("id").eq("slug", slug).maybeSingle();
  if (clash) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: villa, error } = await supabase
    .from("villas")
    .insert({
      owner_id: owner.id,
      name,
      slug,
      area,
      rental_mode: mode,
      capacity,
      price_weekday: mode === "hourly" ? null : weekday,
      price_hourly: mode === "nightly" ? null : hourly,
      min_hours: mode === "nightly" ? null : 3,
      open_time: mode === "nightly" ? null : "08:00",
      close_time: mode === "nightly" ? null : "22:00",
      relation: str(form.get("relation")) === "manager" ? "manager" : "owner",
      status: "submitted",
    })
    .select("id")
    .single();
  if (error || !villa) back("/admin/villa/baru", "Gagal membuat villa: " + (error?.message ?? ""));
  const contact = await supabase.from("villa_contacts").upsert({ villa_id: villa.id, wa_number: wa });
  const bank = str(form.get("bank_account_name"));
  if (bank && !owner.bank_account_name) await supabase.from("profiles").update({ bank_account_name: bank.slice(0, 80) }).eq("id", owner.id);
  await log(supabase, user.id, "buat_villa_atas_nama", "villas", villa.id, null, { owner: email, name });
  revalidatePath("/admin", "layout");
  redirect(`/owner/villa/${villa.id}?pesan=${encodeURIComponent(contact.error ? "Villa dibuat, tapi nomor WA gagal tersimpan. Isi lagi di bawah." : "Villa dibuat. Lengkapi titik peta, foto, dan detailnya.")}`);
}

// ---------------------------------------------------- Perubahan menunggu (FR-15)

export async function decideChange(changeId: string, approve: boolean) {
  const { supabase, user } = await requireAdmin();
  const { data: ch } = await supabase.from("villa_pending_changes").select("*").eq("id", changeId).single();
  if (!ch || ch.status !== "pending") back("/admin/perubahan", "Perubahan sudah diputuskan.");
  if (approve) {
    const c = ch.changes as Record<string, unknown>;
    const villaPatch: Record<string, unknown> = {};
    for (const k of ["name", "address", "latitude", "longitude"]) if (k in c) villaPatch[k] = c[k];
    if (Object.keys(villaPatch).length) {
      const { error } = await supabase.from("villas").update(villaPatch).eq("id", ch.villa_id);
      if (error) back("/admin/perubahan", "Gagal menerapkan: " + error.message);
    }
    if (typeof c.wa_number === "string") {
      const { error } = await supabase.from("villa_contacts").upsert({ villa_id: ch.villa_id, wa_number: c.wa_number, updated_at: new Date().toISOString() });
      if (error) back("/admin/perubahan", "Nomor WA gagal diterapkan. Coba lagi.");
    }
    if (typeof c.cover_photo_id === "string") {
      const { data: ph } = await supabase.from("villa_photos").select("id").eq("id", c.cover_photo_id).eq("villa_id", ch.villa_id).maybeSingle();
      if (!ph) back("/admin/perubahan", "Foto yang diusulkan sudah dihapus owner. Tolak perubahan ini.");
      await supabase.from("villa_photos").update({ is_cover: false }).eq("villa_id", ch.villa_id).eq("is_cover", true);
      const { error } = await supabase.from("villa_photos").update({ is_cover: true }).eq("id", ph.id);
      if (error) back("/admin/perubahan", "Foto sampul gagal diterapkan. Coba lagi.");
    }
  }
  await supabase
    .from("villa_pending_changes")
    .update({ status: approve ? "approved" : "rejected", reviewed_by: user.id, reviewed_at: new Date().toISOString() })
    .eq("id", changeId);
  await log(supabase, user.id, approve ? "setujui_perubahan" : "tolak_perubahan", "villa_pending_changes", changeId, null, ch.changes);
  back("/admin/perubahan", approve ? "Perubahan diterapkan." : "Perubahan ditolak.");
}

// ---------------------------------------------------------- Paket (FR-11)

export async function savePackage(id: string | null, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const row = {
    name: str(form.get("name")),
    price_monthly: int(form.get("price_monthly")),
    max_villas: int(form.get("max_villas")),
    max_photos: int(form.get("max_photos")),
    trial_days: int(form.get("trial_days")),
    display_priority: int(form.get("display_priority")) ?? 0,
    is_active: form.get("is_active") === "on",
  };
  if (!row.name || row.price_monthly == null || !row.max_villas || !row.max_photos || row.trial_days == null)
    back("/admin/paket", "Semua kolom paket wajib diisi.");
  const { error } = id ? await supabase.from("packages").update(row).eq("id", id) : await supabase.from("packages").insert(row);
  if (!error) await log(supabase, user.id, id ? "ubah_paket" : "buat_paket", "packages", id ?? row.name!, null, row);
  back("/admin/paket", error ? "Gagal menyimpan paket." : "Paket tersimpan.");
}

// ------------------------------------------------------ Langganan (FR-12)

export async function updateSubscription(subId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const { data: sub } = await supabase.from("subscriptions").select("*").eq("id", subId).single();
  if (!sub) back("/admin/langganan", "Langganan tidak ditemukan.");
  const op = String(form.get("op"));
  const patch: Record<string, unknown> = {};
  if (op === "extend") {
    const months = Math.max(1, Math.min(12, int(form.get("months")) ?? 1));
    const base = Math.max(Date.now(), sub.ends_at ? Date.parse(sub.ends_at) : 0);
    patch.status = "active";
    patch.starts_at = sub.status === "active" ? sub.starts_at : new Date().toISOString();
    patch.ends_at = new Date(base + months * 30 * 86400000).toISOString();
    patch.transfer_note = str(form.get("note")) ?? sub.transfer_note;
  } else if (op === "expire") {
    patch.status = "expired";
    patch.ends_at = new Date().toISOString();
  } else if (op === "package") {
    patch.package_id = str(form.get("package_id"));
  } else back("/admin/langganan", "Aksi tidak dikenal.");
  const { error } = await supabase.from("subscriptions").update(patch).eq("id", subId);
  if (!error) await log(supabase, user.id, `langganan_${op}`, "subscriptions", subId, sub, patch);
  back("/admin/langganan", error ? "Gagal memperbarui langganan." : "Langganan diperbarui.");
}

// ------------------------------------------------- Laporan (FR-13, FR-21)

export async function updateReport(reportId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const status = String(form.get("status"));
  if (!["new", "in_progress", "done"].includes(status)) back("/admin/laporan", "Status tidak valid.");
  const { error } = await supabase
    .from("listing_reports")
    .update({ status, admin_note: str(form.get("admin_note")) })
    .eq("id", reportId);
  if (!error) await log(supabase, user.id, "ubah_laporan", "listing_reports", reportId, null, { status });
  back("/admin/laporan", error ? "Gagal menyimpan." : "Laporan diperbarui.");
}

export async function takeDownVilla(villaId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const reason = str(form.get("reason")) ?? "Diturunkan sementara oleh admin karena laporan.";
  const { error } = await supabase.from("villas").update({ status: "rejected", rejection_reason: reason }).eq("id", villaId);
  if (!error) await log(supabase, user.id, "turunkan_villa", "villas", villaId, null, { reason });
  back("/admin/laporan", error ? "Gagal menurunkan villa." : "Villa diturunkan dari halaman publik.");
}

export async function setVillaStatus(villaId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const status = String(form.get("status"));
  if (!["published", "inactive"].includes(status)) back("/admin/villa", "Status tidak valid.");
  const { data: v } = await supabase.from("villas").select("status, approved_at").eq("id", villaId).single();
  if (!v?.approved_at) back("/admin/villa", "Villa ini belum pernah di-ACC. Proses lewat Antrean ACC.");
  const { error } = await supabase.from("villas").update({ status, ...(status === "published" ? { rejection_reason: null } : {}) }).eq("id", villaId);
  if (!error) await log(supabase, user.id, "status_villa", "villas", villaId, { status: v.status }, { status });
  back("/admin/villa", error ? "Gagal mengubah status." : "Status villa diubah.");
}

// ------------------------------------------------------------ Ulasan (FR-18)

export async function moderateReview(id: string, show: boolean) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("moderate_review", { p_id: id, p_show: show });
  back("/admin/ulasan", error ? "Gagal mengubah ulasan." : show ? "Ulasan ditayangkan." : "Ulasan disembunyikan.");
}

// ------------------------------------------------------------ Blokir (FR-14)

export async function addBlock(form: FormData) {
  const { supabase, user } = await requireAdmin();
  const type = String(form.get("type"));
  const raw = str(form.get("value"));
  if (!["nik", "wa", "email"].includes(type) || !raw) back("/admin/blokir", "Jenis dan nilai wajib diisi.");
  const norm = type === "email" ? raw.toLowerCase() : type === "wa" ? normalizeWa(raw) : raw.replace(/\D/g, "");
  if (!norm || (type === "nik" && norm.length !== 16)) back("/admin/blokir", "Nilai tidak valid. NIK 16 angka, WA seperti 081234567890.");
  const { error } = await supabase.from("blocklist").insert({ type, value_hash: hash(norm), reason: str(form.get("reason")), created_by: user.id });
  back("/admin/blokir", error ? (error.code === "23505" ? "Sudah ada di daftar blokir." : "Gagal menambah.") : "Ditambahkan ke daftar blokir.");
}

export async function removeBlock(id: string) {
  const { supabase, user } = await requireAdmin();
  await supabase.from("blocklist").delete().eq("id", id);
  await log(supabase, user.id, "hapus_blokir", "blocklist", id);
  back("/admin/blokir", "Dihapus dari daftar blokir.");
}
