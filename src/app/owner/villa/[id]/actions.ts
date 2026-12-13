"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cleanFacilities } from "@/lib/custom-facilities";
import { fetchNearbyFromOSM } from "@/lib/nearby";
import { validIcalUrl } from "@/lib/ical-hosts";
import { inBatu, normalizeWa } from "@/lib/wa";

export type SaveState = { ok?: string; error?: string } | undefined;

const num = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : null;
};
const str = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s || null;
};
/**
 * Simpan perubahan villa. Perubahan sensitif (nama, alamat/titik peta, nomor WA)
 * dari owner masuk antrian tinjauan admin (FR-06, FR-15); admin langsung tersimpan.
 */
export async function saveVilla(villaId: string, _: SaveState, form: FormData): Promise<SaveState> {
  const { supabase, profile } = await requireUser();
  const isAdmin = profile.role === "admin";

  const { data: current } = await supabase
    .from("villas")
    .select("id, name, address, latitude, longitude, owner_id, status, ical_url")
    .eq("id", villaId)
    .maybeSingle();
  if (!current) return { error: "Villa tidak ditemukan." };
  const { data: contact } = await supabase.from("villa_contacts").select("wa_number").eq("villa_id", villaId).maybeSingle();

  const mode = String(form.get("rental_mode"));
  if (!["nightly", "hourly", "both"].includes(mode)) return { error: "Mode sewa tidak valid." };
  const capacity = num(form.get("capacity"));
  if (!capacity || capacity < 1) return { error: "Kapasitas wajib diisi." };
  const priceWeekday = num(form.get("price_weekday"));
  const priceHourly = num(form.get("price_hourly"));
  if (mode !== "hourly" && !priceWeekday) return { error: "Harga weekday wajib untuk sewa per malam." };
  if (mode !== "nightly" && !priceHourly) return { error: "Harga per jam wajib untuk sewa per jam." };

  const openAt = str(form.get("open_time"));
  const closeAt = str(form.get("close_time"));
  const minHours = num(form.get("min_hours")) ?? 1;
  if (mode !== "nightly") {
    // Tanpa ini tamu melihat daftar jam yang kosong dan tidak bisa memesan.
    if (!openAt || !closeAt) return { error: "Isi jam buka dan jam tutup untuk sewa per jam." };
    const span = Number(closeAt.slice(0, 2)) - Number(openAt.slice(0, 2));
    if (span <= 0) return { error: "Jam tutup harus setelah jam buka, paling malam 23.00." };
    if (minHours < 1 || minHours > span) return { error: `Minimal jam sewa harus antara 1 dan ${span} jam (sesuai jam buka).` };
  }

  const custom = cleanFacilities(form.getAll("custom_facility").map(String));
  if ("error" in custom) return custom;

  const direct = {
    description: str(form.get("description")),
    village: str(form.get("village")),
    rental_mode: mode,
    // Cara sewa yang dimatikan tidak disentuh, supaya harganya masih ada saat diaktifkan lagi.
    ...(mode !== "hourly" && { price_weekday: priceWeekday, price_weekend: num(form.get("price_weekend")) }),
    ...(mode !== "nightly" && {
      price_hourly: priceHourly,
      min_hours: minHours,
      open_time: openAt,
      close_time: closeAt,
    }),
    capacity,
    bedrooms: num(form.get("bedrooms")) ?? 1,
    bathrooms: num(form.get("bathrooms")) ?? 1,
    rules: str(form.get("rules")),
    ical_url: str(form.get("ical_url")),
  };

  const waRaw = str(form.get("wa_number"));
  const wa = normalizeWa(waRaw);
  if (waRaw && !wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890" };
  if (!waRaw && contact) return { error: "Nomor WhatsApp tidak boleh kosong, karena tamu menghubungimu lewat nomor itu." };
  const sensitive: Record<string, unknown> = {};
  const name = str(form.get("name"));
  const address = str(form.get("address"));
  const lat = form.get("latitude") ? Number(form.get("latitude")) : null;
  const lng = form.get("longitude") ? Number(form.get("longitude")) : null;
  if (!name || name.length < 3 || name.length > 80) return { error: "Nama villa 3 sampai 80 huruf." };
  if ((lat === null) !== (lng === null) || (lat !== null && lng !== null && !inBatu(lat, lng))) return { error: "Titik peta harus di sekitar Kota Batu." };
  if (name !== current.name) sensitive.name = name;
  if (address !== current.address) sensitive.address = address;
  if (lat !== current.latitude) sensitive.latitude = lat;
  if (lng !== current.longitude) sensitive.longitude = lng;
  if (wa && wa !== contact?.wa_number) sensitive.wa_number = wa;
  if (direct.ical_url && !validIcalUrl(direct.ical_url)) return { error: "Link kalender harus dari Airbnb, Booking.com, Agoda, Vrbo, Trip.com, Tiket, Traveloka, atau Google Calendar." };

  // Sebelum di-ACC semua data diperiksa admin, jadi owner boleh langsung mengubahnya.
  const directSensitive = isAdmin || current.status === "submitted" || current.status === "rejected";
  const { wa_number, ...villaFields } = sensitive;

  const { data: saved, error } = await supabase
    .from("villas")
    .update(directSensitive ? { ...direct, ...villaFields } : direct)
    .eq("id", villaId)
    .select("id");
  if (error || !saved?.length) return { error: "Gagal menyimpan. Periksa isian lalu coba lagi." };
  if (directSensitive && wa_number) {
    const r = await supabase.from("villa_contacts").upsert({ villa_id: villaId, wa_number: wa_number as string, updated_at: new Date().toISOString() });
    if (r.error) return { error: "Nomor WA gagal disimpan. Coba lagi." };
  }

  // Fasilitas: ganti seluruh set
  const fac = form.getAll("facility").map(Number).filter(Boolean);
  await supabase.from("villa_facilities").delete().eq("villa_id", villaId);
  if (fac.length) await supabase.from("villa_facilities").insert(fac.map((f) => ({ villa_id: villaId, facility_id: f })));
  const del = await supabase.from("villa_custom_facilities").delete().eq("villa_id", villaId);
  const ins = custom.names.length
    ? await supabase.from("villa_custom_facilities").insert(custom.names.map((name, i) => ({ villa_id: villaId, name, sort_order: i })))
    : null;
  if (del.error || ins?.error) return { error: "Fasilitas tambahan gagal disimpan. Coba simpan lagi." };

  let note = "Perubahan tersimpan.";
  if (direct.ical_url && direct.ical_url !== current.ical_url) note += " Kalender iCal sedang diambil, hasilnya terlihat di halaman Kalender dalam 1–2 menit.";
  if (isAdmin && Object.keys(sensitive).length) {
    await supabase.from("admin_activity_log").insert({ admin_id: profile.id, action: "ubah_villa_sensitif", target_table: "villas", target_id: villaId, new_value: sensitive });
  }
  if (!directSensitive && Object.keys(sensitive).length) {
    // Jangan kirim ulang usulan yang sama bila owner menekan Simpan beberapa kali.
    const { data: waiting } = await supabase.from("villa_pending_changes").select("changes").eq("villa_id", villaId).eq("status", "pending").order("created_at");
    const asked = Object.assign({}, ...(waiting ?? []).map((w) => w.changes)) as Record<string, unknown>;
    const fresh = Object.fromEntries(Object.entries(sensitive).filter(([k, val]) => asked[k] !== val));
    if (Object.keys(fresh).length) {
      const r = await supabase.from("villa_pending_changes").insert({ villa_id: villaId, requested_by: profile.id, changes: fresh });
      if (r.error) return { error: "Data lain tersimpan, tapi usulan ganti nama/alamat/WA gagal dikirim. Coba simpan lagi." };
    }
    note += " Nama, alamat, titik peta, atau nomor WA menunggu persetujuan admin; villa tetap tayang dengan data lama.";
  }
  revalidatePath(`/owner/villa/${villaId}`);
  revalidatePath("/owner");
  revalidatePath("/villa/[slug]", "page");
  return { ok: note };
}

export async function cancelChanges(villaId: string): Promise<string | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("villa_pending_changes").delete().eq("villa_id", villaId).eq("status", "pending").select("id");
  revalidatePath(`/owner/villa/${villaId}`);
  revalidatePath("/owner", "layout");
  revalidatePath("/admin", "layout");
  return error ? "Gagal membatalkan. Coba lagi." : data?.length ? null : "Usulan ini sudah diputuskan admin.";
}

const DRAFT = ["submitted", "rejected"];

export async function deletePhoto(villaId: string, photoId: string): Promise<string | null> {
  const { supabase, profile } = await requireUser();
  const [{ data: villa }, { data: photos }] = await Promise.all([
    supabase.from("villas").select("status").eq("id", villaId).maybeSingle(),
    supabase.from("villa_photos").select("id, storage_path, is_cover, sort_order").eq("villa_id", villaId).order("sort_order"),
  ]);
  const photo = photos?.find((p) => p.id === photoId);
  if (!villa || !photo) return "Foto tidak ditemukan.";
  const locked = profile.role !== "admin" && !DRAFT.includes(villa.status);
  if (locked && photos!.length <= 3) return "Villa yang tayang butuh minimal 3 foto. Tambah foto baru dulu.";
  if (locked && photo.is_cover) return "Ini foto sampul. Pilih sampul lain dulu, lalu hapus foto ini setelah disetujui admin.";
  const { error } = await supabase.from("villa_photos").delete().eq("id", photoId).eq("villa_id", villaId);
  if (error) return "Gagal menghapus foto.";
  if (!photo.storage_path.startsWith("http")) await supabase.storage.from("villa-photos").remove([photo.storage_path]);
  const next = photos!.find((p) => p.id !== photoId);
  if (photo.is_cover && next) await supabase.from("villa_photos").update({ is_cover: true }).eq("id", next.id);
  revalidatePath(`/owner/villa/${villaId}`);
  revalidatePath("/villa/[slug]", "page");
  return null;
}

export async function setCover(villaId: string, photoId: string): Promise<{ text: string; ok?: boolean }> {
  const { supabase, profile } = await requireUser();
  const { data: villa } = await supabase.from("villas").select("status").eq("id", villaId).maybeSingle();
  if (!villa) return { text: "Villa tidak ditemukan." };
  if (profile.role === "admin" || DRAFT.includes(villa.status)) {
    await supabase.from("villa_photos").update({ is_cover: false }).eq("villa_id", villaId).eq("is_cover", true);
    const { error } = await supabase.from("villa_photos").update({ is_cover: true }).eq("id", photoId).eq("villa_id", villaId);
    revalidatePath(`/owner/villa/${villaId}`);
    revalidatePath("/villa/[slug]", "page");
    return error ? { text: "Gagal mengganti sampul." } : { text: "Foto sampul diganti.", ok: true };
  }
  const { data: waiting } = await supabase.from("villa_pending_changes").select("changes").eq("villa_id", villaId).eq("status", "pending");
  if ((waiting ?? []).some((w) => (w.changes as Record<string, unknown>).cover_photo_id === photoId)) return { text: "Foto ini sudah diajukan jadi sampul. Tunggu admin ya.", ok: true };
  const { error } = await supabase.from("villa_pending_changes").insert({ villa_id: villaId, requested_by: profile.id, changes: { cover_photo_id: photoId } });
  revalidatePath(`/owner/villa/${villaId}`);
  return error ? { text: "Gagal mengirim usulan." } : { text: "Ganti foto sampul menunggu persetujuan admin.", ok: true };
}

// ------------------------------------------------- Tempat terdekat (lokasi)

const NEARBY_CATS = ["harian", "makan", "ibadah", "kesehatan", "transportasi", "wisata"];

/** Ambil ulang tempat terdekat dari OpenStreetMap; entri manual tidak tersentuh. */
export async function refreshNearby(villaId: string): Promise<string> {
  const { supabase } = await requireUser();
  const { data: v } = await supabase.from("villas").select("latitude, longitude").eq("id", villaId).maybeSingle();
  if (!v) return "Villa tidak ditemukan.";
  if (v.latitude == null || v.longitude == null) return "Pilih titik villa di peta dulu, lalu simpan.";
  let places;
  try {
    places = await fetchNearbyFromOSM(v.latitude, v.longitude);
  } catch {
    return "Server peta sedang sibuk. Coba lagi beberapa menit lagi.";
  }
  const del = await supabase.from("villa_nearby_places").delete().eq("villa_id", villaId).eq("source", "osm");
  if (del.error) return "Gagal menyimpan.";
  if (places.length) {
    const ins = await supabase.from("villa_nearby_places").insert(places.map((p) => ({ ...p, villa_id: villaId, source: "osm" })));
    if (ins.error) return "Gagal menyimpan.";
  }
  revalidatePath(`/owner/villa/${villaId}`);
  revalidatePath("/villa/[slug]", "page");
  return `${places.length} tempat ditemukan dari peta.`;
}

export async function addNearby(villaId: string, form: FormData): Promise<string> {
  const { supabase } = await requireUser();
  const category = String(form.get("category"));
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const dist = Number(String(form.get("distance") ?? "").replace(",", "."));
  const unit = String(form.get("unit"));
  const meters = Math.round(unit === "km" ? dist * 1000 : dist);
  if (!NEARBY_CATS.includes(category) || !name || !Number.isFinite(meters) || meters < 0 || meters > 50000)
    return "Isi kategori, nama, dan jarak dengan benar.";
  const { error } = await supabase.from("villa_nearby_places").insert({ villa_id: villaId, category, name, distance_m: meters, source: "manual" });
  if (error) return "Gagal menambah.";
  revalidatePath(`/owner/villa/${villaId}`);
  revalidatePath("/villa/[slug]", "page");
  return "Tempat ditambahkan.";
}

export async function deleteNearby(villaId: string, id: string): Promise<string> {
  const { supabase } = await requireUser();
  await supabase.from("villa_nearby_places").delete().eq("id", id).eq("villa_id", villaId);
  revalidatePath(`/owner/villa/${villaId}`);
  revalidatePath("/villa/[slug]", "page");
  return "Tempat dihapus.";
}
