"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cleanFacilities } from "@/lib/custom-facilities";
import { fetchNearbyFromOSM } from "@/lib/nearby";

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
function normalizeWa(v: string | null) {
  if (!v) return null;
  let d = v.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : "invalid";
}

/**
 * Simpan perubahan villa. Perubahan sensitif (nama, alamat/titik peta, nomor WA)
 * dari owner masuk antrian tinjauan admin (FR-06, FR-15); admin langsung tersimpan.
 */
export async function saveVilla(villaId: string, _: SaveState, form: FormData): Promise<SaveState> {
  const { supabase, profile } = await requireUser();
  const isAdmin = profile.role === "admin";

  const { data: current } = await supabase
    .from("villas")
    .select("id, name, address, latitude, longitude, owner_id")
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
      min_hours: num(form.get("min_hours")) ?? 1,
      open_time: str(form.get("open_time")),
      close_time: str(form.get("close_time")),
    }),
    capacity,
    bedrooms: num(form.get("bedrooms")) ?? 1,
    bathrooms: num(form.get("bathrooms")) ?? 1,
    rules: str(form.get("rules")),
    ical_url: str(form.get("ical_url")),
  };

  const wa = normalizeWa(str(form.get("wa_number")));
  if (wa === "invalid") return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890" };
  const sensitive: Record<string, unknown> = {};
  const name = str(form.get("name"));
  const address = str(form.get("address"));
  const lat = form.get("latitude") ? Number(form.get("latitude")) : null;
  const lng = form.get("longitude") ? Number(form.get("longitude")) : null;
  if (name && name !== current.name) sensitive.name = name;
  if (address !== current.address) sensitive.address = address;
  if (lat !== current.latitude) sensitive.latitude = lat;
  if (lng !== current.longitude) sensitive.longitude = lng;
  if (wa && wa !== contact?.wa_number) sensitive.wa_number = wa;

  const { error } = await supabase.from("villas").update(direct).eq("id", villaId);
  if (error) return { error: "Gagal menyimpan. " + (error.message.includes("Tidak diizinkan") ? "Akses ditolak." : "") };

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
  if (Object.keys(sensitive).length) {
    if (isAdmin) {
      const { wa_number, ...villaFields } = sensitive;
      if (Object.keys(villaFields).length) await supabase.from("villas").update(villaFields).eq("id", villaId);
      if (wa_number) await supabase.from("villa_contacts").upsert({ villa_id: villaId, wa_number: wa_number as string, updated_at: new Date().toISOString() });
      await supabase.from("admin_activity_log").insert({ admin_id: profile.id, action: "ubah_villa_sensitif", target_table: "villas", target_id: villaId, new_value: sensitive });
    } else {
      await supabase.from("villa_pending_changes").insert({ villa_id: villaId, requested_by: profile.id, changes: sensitive });
      note = "Perubahan tersimpan. Nama, alamat, atau nomor WA menunggu persetujuan admin; villa tetap tayang dengan data lama.";
    }
  }
  revalidatePath(`/owner/villa/${villaId}`);
  revalidatePath("/owner");
  revalidatePath("/villa/[slug]", "page");
  return { ok: note };
}

export async function deletePhoto(villaId: string, photoId: string, path: string) {
  const { supabase } = await requireUser();
  await supabase.from("villa_photos").delete().eq("id", photoId).eq("villa_id", villaId);
  if (!path.startsWith("http")) await supabase.storage.from("villa-photos").remove([path]);
  revalidatePath(`/owner/villa/${villaId}`);
}

export async function setCover(villaId: string, photoId: string) {
  const { supabase, profile } = await requireUser();
  if (profile.role === "admin") {
    await supabase.from("villa_photos").update({ is_cover: false }).eq("villa_id", villaId);
    await supabase.from("villa_photos").update({ is_cover: true }).eq("id", photoId);
  } else {
    await supabase.from("villa_pending_changes").insert({ villa_id: villaId, requested_by: profile.id, changes: { cover_photo_id: photoId } });
  }
  revalidatePath(`/owner/villa/${villaId}`);
  return profile.role === "admin" ? "Foto sampul diganti." : "Ganti foto sampul menunggu persetujuan admin.";
}

// ------------------------------------------------- Tempat terdekat (lokasi)

const NEARBY_CATS = ["harian", "makan", "ibadah", "kesehatan", "transportasi", "wisata"];

/** Ambil ulang tempat terdekat dari OpenStreetMap; entri manual tidak tersentuh. */
export async function refreshNearby(villaId: string): Promise<string> {
  const { supabase } = await requireUser();
  const { data: v } = await supabase.from("villas").select("latitude, longitude").eq("id", villaId).maybeSingle();
  if (!v) return "Villa tidak ditemukan.";
  if (v.latitude == null || v.longitude == null) return "Isi titik lokasi (latitude & longitude) dulu.";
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
