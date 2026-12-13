"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cleanFacilities } from "@/lib/custom-facilities";

export type RegistrationInput = {
  name: string;
  area: string;
  village: string;
  address: string;
  latitude: string;
  longitude: string;
  description: string;
  rental_mode: "nightly" | "hourly" | "both";
  capacity: string;
  bedrooms: string;
  bathrooms: string;
  price_weekday: string;
  price_weekend: string;
  price_hourly: string;
  min_hours: string;
  facilities: number[];
  custom_facilities: string[];
  wa_number: string;
  relation: "owner" | "manager";
  rules: string;
};

const AREAS = ["batu", "bumiaji", "junrejo"];

function int(v: string, min = 0) {
  const n = Number(String(v).replace(/[^\d]/g, ""));
  return Number.isFinite(n) && String(v).trim() !== "" && n >= min ? Math.round(n) : null;
}
function num(v: string) {
  const n = Number(v);
  return v.trim() !== "" && Number.isFinite(n) ? n : null;
}
function normalizeWa(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : null;
}
function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 60);
}

/** Simpan pengajuan villa baru (status "submitted", menunggu ACC admin). */
export async function submitRegistration(input: RegistrationInput): Promise<{ id?: string; error?: string }> {
  const { supabase, user } = await requireUser("/daftar-villa");

  const name = input.name.trim().slice(0, 100);
  if (name.length < 3) return { error: "Nama villa minimal 3 huruf." };
  if (!AREAS.includes(input.area)) return { error: "Pilih kecamatan villa." };
  const capacity = int(input.capacity, 1);
  if (!capacity) return { error: "Isi kapasitas tamu." };
  const mode = (["nightly", "hourly", "both"] as const).includes(input.rental_mode) ? input.rental_mode : "nightly";
  const weekday = int(input.price_weekday, 1);
  const hourly = int(input.price_hourly, 1);
  if (mode !== "hourly" && !weekday) return { error: "Isi harga per malam (hari biasa)." };
  if (mode !== "nightly" && !hourly) return { error: "Isi harga per jam." };
  const wa = normalizeWa(input.wa_number);
  if (!wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 081234567890." };
  const custom = cleanFacilities(input.custom_facilities);
  if ("error" in custom) return custom;
  const lat = num(input.latitude);
  const lng = num(input.longitude);
  if ((lat !== null || lng !== null) && !(lat !== null && lng !== null && lat > -8.1 && lat < -7.6 && lng > 112.3 && lng < 112.8)) {
    return { error: "Titik lokasi harus berada di sekitar Kota Batu." };
  }

  // Batasi pengajuan beruntun.
  const { count } = await supabase.from("villas").select("id", { count: "exact", head: true }).eq("owner_id", user.id).eq("status", "submitted");
  if ((count ?? 0) >= 3) return { error: "Kamu masih punya 3 pengajuan yang menunggu ACC. Tunggu dulu ya." };

  let slug = slugify(name) || "villa";
  const { data: clash } = await supabase.from("villas").select("id").eq("slug", slug).maybeSingle();
  if (clash) slug = `${slug}-${crypto.randomUUID().slice(0, 4)}`;

  const { data: villa, error } = await supabase
    .from("villas")
    .insert({
      owner_id: user.id,
      name,
      slug,
      area: input.area,
      village: input.village.trim().slice(0, 80) || null,
      address: input.address.trim().slice(0, 300) || null,
      latitude: lat,
      longitude: lng,
      description: input.description.trim().slice(0, 3000) || null,
      rules: input.rules.trim().slice(0, 2000) || null,
      rental_mode: mode,
      capacity,
      bedrooms: int(input.bedrooms, 1) ?? 1,
      bathrooms: int(input.bathrooms, 1) ?? 1,
      price_weekday: mode === "hourly" ? null : weekday,
      price_weekend: mode === "hourly" ? null : int(input.price_weekend, 1) ?? weekday,
      price_hourly: mode === "nightly" ? null : hourly,
      min_hours: mode === "nightly" ? null : int(input.min_hours, 1) ?? 3,
      open_time: mode === "nightly" ? null : "08:00",
      close_time: mode === "nightly" ? null : "22:00",
      relation: input.relation === "manager" ? "manager" : "owner",
      status: "submitted",
    })
    .select("id")
    .single();
  if (error || !villa) return { error: "Gagal menyimpan pengajuan. Coba lagi." };

  await supabase.from("villa_contacts").upsert({ villa_id: villa.id, wa_number: wa });
  const fac = [...new Set(input.facilities)].filter((n) => Number.isInteger(n)).slice(0, 40);
  if (fac.length) await supabase.from("villa_facilities").insert(fac.map((facility_id) => ({ villa_id: villa.id, facility_id })));
  if (custom.names.length) await supabase.from("villa_custom_facilities").insert(custom.names.map((name, i) => ({ villa_id: villa.id, name, sort_order: i })));

  revalidatePath("/owner");
  revalidatePath("/admin", "layout");
  return { id: villa.id };
}
