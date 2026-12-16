"use server";

import { sanitizeKtp, type KtpData } from "@/lib/ktp";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { cleanFacilities } from "@/lib/custom-facilities";
import { inBatu, normalizeWa } from "@/lib/wa";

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
  nik: string;
  ktp: KtpData;
  bank_account_name: string;
  nib_number: string;
  package_id: string;
  agree: boolean;
};

const AREAS = ["batu", "bumiaji", "junrejo"];

function int(v: string, min = 0) {
  const s = String(v).replace(/[^\d]/g, "");
  const n = Number(s);
  return s !== "" && n >= min && n < 1_000_000_000 ? n : null;
}

const ERR: Record<string, string> = {
  email_unverified: "Email akunmu belum diverifikasi. Cek kotak masuk email dulu ya.",
  invalid_name: "Nama villa 3 sampai 80 huruf.",
  invalid_wa: "Nomor WhatsApp tidak valid. Contoh: 081234567890.",
  invalid_nik: "NIK harus 16 angka sesuai KTP.",
  invalid_bank: "Isi nama pemilik rekening.",
  invalid_location: "Pilih titik villa di peta Kota Batu.",
  invalid_capacity: "Isi kapasitas tamu.",
  invalid_price: "Isi harga sewa.",
  terms_required: "Setujui Syarat & Ketentuan dan Kebijakan Privasi.",
  already_submitted: "Kamu masih punya pengajuan yang menunggu ACC. Tunggu hasilnya dulu ya.",
  package_full: "Jumlah villa di paketmu sudah penuh. Hubungi admin untuk ganti paket.",
  document_missing: "Dokumen belum lengkap atau gagal terunggah. Unggah ulang lalu kirim lagi.",
  // Sengaja umum, supaya pelaku tidak tahu data mana yang diblokir (FR-15).
  blocked: "Pengajuan tidak bisa diproses. Hubungi admin untuk bantuan.",
};

/** Simpan pengajuan villa baru (menunggu ACC). Dokumen sudah diunggah lebih dulu oleh browser. */
export async function submitRegistration(input: RegistrationInput, documents: { type: string; path: string }[]): Promise<{ id?: string; error?: string }> {
  const { supabase } = await requireUser("/daftar-villa");
  if (!AREAS.includes(input.area)) return { error: "Pilih kecamatan villa." };
  const mode = (["nightly", "hourly", "both"] as const).find((m) => m === input.rental_mode) ?? "nightly";
  const custom = cleanFacilities(input.custom_facilities);
  if ("error" in custom) return custom;
  const lat = Number(input.latitude);
  const lng = Number(input.longitude);
  if (!input.latitude || !input.longitude || !inBatu(lat, lng)) return { error: ERR.invalid_location };
  const wa = normalizeWa(input.wa_number);
  if (!wa) return { error: ERR.invalid_wa };

  const { data, error } = await supabase.rpc("submit_villa", {
    p: {
      name: input.name.trim(),
      area: input.area,
      village: input.village,
      address: input.address,
      latitude: lat,
      longitude: lng,
      description: input.description,
      rules: input.rules,
      rental_mode: mode,
      capacity: int(input.capacity, 1),
      bedrooms: int(input.bedrooms) ?? 1,
      bathrooms: int(input.bathrooms) ?? 1,
      price_weekday: int(input.price_weekday, 1),
      price_weekend: int(input.price_weekend, 1),
      price_hourly: int(input.price_hourly, 1),
      min_hours: Math.min(int(input.min_hours, 1) ?? 3, 24),
      relation: input.relation === "manager" ? "manager" : "owner",
      wa_number: wa,
      nik: input.ktp?.nik || input.nik,
      ktp: sanitizeKtp(input.ktp),
      bank_account_name: input.bank_account_name,
      nib_number: input.nib_number,
      package_id: input.package_id,
      agree: input.agree === true,
      facilities: [...new Set(input.facilities)].filter(Number.isInteger).slice(0, 60),
      custom_facilities: custom.names,
      documents: documents.slice(0, 8).map((d) => ({ type: String(d.type), path: String(d.path) })),
    },
  });
  if (error || !data) return { error: ERR[error?.message ?? ""] ?? "Gagal menyimpan pengajuan. Periksa lagi isiannya lalu coba lagi." };

  revalidatePath("/owner", "layout");
  revalidatePath("/admin", "layout");
  return { id: data as string };
}
