"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { addDays, todayWIB } from "@/lib/format";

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

function normalizeWa(v: string | null) {
  if (!v) return null;
  let d = v.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : null;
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

export async function approveVilla(villaId: string, form: FormData) {
  const { supabase, user } = await requireAdmin();
  const { data: v } = await supabase.from("villas").select("id, name, owner_id, status, nib_number").eq("id", villaId).single();
  if (!v) back("/admin/acc", "Villa tidak ditemukan.");
  const { data: cl } = await supabase.from("approval_checklists").select("*").eq("villa_id", villaId).maybeSingle();
  if (!cl || CHECKS.some((k) => !cl[k])) back("/admin/acc", `Checklist ${v.name} belum lengkap.`);

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("villas")
    .update({
      status: "published",
      approved_at: now,
      approved_by: user.id,
      rejection_reason: null,
      nib_deadline: v.nib_number ? null : addDays(todayWIB(), 90), // FR-16
    })
    .eq("id", villaId);
  if (error) back("/admin/acc", "Gagal ACC: " + error.message);

  // Peran owner + badge terverifikasi.
  const { data: owner } = await supabase.from("profiles").select("role, verified_at").eq("id", v.owner_id).single();
  await supabase
    .from("profiles")
    .update({ role: owner?.role === "admin" ? "admin" : "owner", verified_at: owner?.verified_at ?? now, verified_by: user.id })
    .eq("id", v.owner_id);

  // Langganan: mulai trial bila belum ada / masih pending (FR-09).
  const { data: sub } = await supabase.from("subscriptions").select("id, status").eq("user_id", v.owner_id).maybeSingle();
  if (!sub || sub.status === "pending") {
    const packageId = str(form.get("package_id"));
    const { data: pkg } = await supabase.from("packages").select("id, trial_days").eq("id", packageId ?? "").maybeSingle();
    if (pkg) {
      const ends = new Date(Date.now() + pkg.trial_days * 86400000).toISOString();
      await supabase
        .from("subscriptions")
        .upsert({ user_id: v.owner_id, package_id: pkg.id, status: "trial", starts_at: now, ends_at: ends }, { onConflict: "user_id" });
    }
  }
  await log(supabase, user.id, "acc_villa", "villas", villaId, { status: v.status }, { status: "published" });
  back("/admin/acc", `${v.name} di-ACC dan tayang.`);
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

  const { data: owner } = await supabase.from("profiles").select("id").ilike("email", email).maybeSingle();
  if (!owner) back("/admin/villa/baru", "Email belum terdaftar. Minta owner daftar dulu di /daftar.");

  let slug = slugify(name);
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
      price_weekday: mode === "hourly" ? null : int(form.get("price_weekday")) ?? 0,
      price_hourly: mode === "nightly" ? null : int(form.get("price_hourly")) ?? 0,
      min_hours: mode === "nightly" ? null : 3,
      open_time: mode === "nightly" ? null : "08:00",
      close_time: mode === "nightly" ? null : "22:00",
      relation: str(form.get("relation")) === "manager" ? "manager" : "owner",
      status: "submitted",
    })
    .select("id")
    .single();
  if (error || !villa) back("/admin/villa/baru", "Gagal membuat villa: " + (error?.message ?? ""));
  await supabase.from("villa_contacts").upsert({ villa_id: villa.id, wa_number: wa });
  await log(supabase, user.id, "buat_villa_atas_nama", "villas", villa.id, null, { owner: email, name });
  revalidatePath("/admin", "layout");
  redirect(`/owner/villa/${villa.id}`);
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
    if (typeof c.wa_number === "string") await supabase.from("villa_contacts").upsert({ villa_id: ch.villa_id, wa_number: c.wa_number });
    if (typeof c.cover_photo_id === "string") {
      await supabase.from("villa_photos").update({ is_cover: false }).eq("villa_id", ch.villa_id);
      await supabase.from("villa_photos").update({ is_cover: true }).eq("id", c.cover_photo_id);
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
  if (!["published", "inactive", "under_review", "rejected", "submitted"].includes(status)) back("/admin/villa", "Status tidak valid.");
  const { error } = await supabase.from("villas").update({ status, ...(status === "published" ? { rejection_reason: null } : {}) }).eq("id", villaId);
  if (!error) await log(supabase, user.id, "status_villa", "villas", villaId, null, { status });
  back("/admin/villa", error ? "Gagal mengubah status." : "Status villa diubah.");
}

// ------------------------------------------------------------ Blokir (FR-14)

export async function addBlock(form: FormData) {
  const { supabase, user } = await requireAdmin();
  const type = String(form.get("type"));
  const raw = str(form.get("value"));
  if (!["nik", "wa", "email", "bank_account"].includes(type) || !raw) back("/admin/blokir", "Jenis dan nilai wajib diisi.");
  const norm = type === "email" ? raw.toLowerCase() : type === "wa" ? normalizeWa(raw) ?? raw.replace(/\D/g, "") : raw.replace(/\D/g, "");
  const hash = createHash("sha256").update(norm).digest("hex");
  const { error } = await supabase.from("blocklist").insert({ type, value_hash: hash, reason: str(form.get("reason")), created_by: user.id });
  back("/admin/blokir", error ? (error.code === "23505" ? "Sudah ada di daftar blokir." : "Gagal menambah.") : "Ditambahkan ke daftar blokir.");
}

export async function removeBlock(id: string) {
  const { supabase, user } = await requireAdmin();
  await supabase.from("blocklist").delete().eq("id", id);
  await log(supabase, user.id, "hapus_blokir", "blocklist", id);
  back("/admin/blokir", "Dihapus dari daftar blokir.");
}
