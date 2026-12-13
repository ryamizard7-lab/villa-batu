"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, FileUp, Loader2, LocateFixed } from "lucide-react";
import { CustomFacilities } from "@/components/custom-facilities";
import { RentalModeSwitches } from "@/components/rental-mode-switches";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { Facility } from "@/lib/types";
import { submitRegistration, type RegistrationInput } from "./actions";

const STEPS = ["Data villa", "Lokasi", "Harga & kapasitas", "Fasilitas", "Kontak & dokumen", "Cek & kirim"];

const DOCS = [
  { type: "ktp", label: "Foto KTP", hint: "Wajib · untuk mencocokkan nama pemilik" },
  { type: "selfie_ktp", label: "Selfie dengan KTP", hint: "Wajib · wajah dan KTP terlihat jelas" },
  { type: "ownership", label: "Bukti kepemilikan / izin kelola", hint: "SHM, PBB, atau surat kuasa pengelola" },
] as const;

const EMPTY: RegistrationInput = {
  name: "", area: "", village: "", address: "", latitude: "", longitude: "", description: "",
  rental_mode: "nightly", capacity: "", bedrooms: "", bathrooms: "", price_weekday: "", price_weekend: "",
  price_hourly: "", min_hours: "3", facilities: [], custom_facilities: [], wa_number: "", relation: "owner", rules: "",
};

export function RegistrationWizard({ facilities, userId }: { facilities: Facility[]; userId: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<RegistrationInput>(EMPTY);
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = <K extends keyof RegistrationInput>(k: K, v: RegistrationInput[K]) => setD((p) => ({ ...p, [k]: v }));
  const input = "mt-1 w-full rounded-xl border border-line px-3 py-3 text-base outline-none focus:border-brand-600";
  const lbl = "block text-sm font-semibold";

  function check(s: number): string | null {
    if (s === 0 && d.name.trim().length < 3) return "Isi nama villa (minimal 3 huruf).";
    if (s === 1 && !d.area) return "Pilih kecamatan villa.";
    if (s === 2) {
      if (!d.capacity) return "Isi kapasitas tamu.";
      if (d.rental_mode !== "hourly" && !d.price_weekday) return "Isi harga per malam.";
      if (d.rental_mode !== "nightly" && !d.price_hourly) return "Isi harga per jam.";
    }
    if (s === 4) {
      if (!/^(\+?62|0)?8\d{7,12}$/.test(d.wa_number.replace(/[\s-]/g, ""))) return "Nomor WhatsApp tidak valid. Contoh: 081234567890.";
      if (!files.ktp || !files.selfie_ktp) return "Unggah foto KTP dan selfie dengan KTP.";
    }
    return null;
  }

  function next() {
    const e = check(step);
    setError(e);
    if (!e) {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function locate() {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        set("latitude", p.coords.latitude.toFixed(6));
        set("longitude", p.coords.longitude.toFixed(6));
      },
      () => setError("Lokasi tidak bisa diambil. Isi manual atau lewati, tim kami akan membantu."),
    );
  }

  function submit() {
    for (let s = 0; s < 5; s++) {
      const e = check(s);
      if (e) {
        setError(e);
        setStep(s);
        return;
      }
    }
    setError(null);
    start(async () => {
      setStatus("Menyimpan data villa…");
      const res = await submitRegistration(d);
      if (!res.id) {
        setError(res.error ?? "Gagal menyimpan.");
        setStatus(null);
        return;
      }
      setStatus("Mengunggah dokumen…");
      const sb = createClient();
      for (const doc of DOCS) {
        const f = files[doc.type];
        if (!f) continue;
        const ext = (f.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = `${userId}/${res.id}-${doc.type}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
        const up = await sb.storage.from("verification-docs").upload(path, f, { contentType: f.type || undefined });
        if (!up.error) {
          await sb.from("verification_documents").insert({ user_id: userId, villa_id: res.id, type: doc.type, storage_path: path });
        }
      }
      router.push(`/owner/villa/${res.id}?pesan=${encodeURIComponent("Pengajuan terkirim! Sekarang tambahkan foto villa agar cepat di-ACC.")}`);
    });
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Penanda langkah */}
      <ol className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1" aria-label="Langkah pendaftaran">
        {STEPS.map((s, i) => (
          <li key={s} className="shrink-0">
            <button
              type="button"
              disabled={i > step}
              onClick={() => setStep(i)}
              className={cn(
                "flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold",
                i === step ? "bg-brand-600 text-white" : i < step ? "bg-brand-50 text-brand-800" : "bg-surface text-muted",
              )}
              aria-current={i === step ? "step" : undefined}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-white/25">{i < step ? <Check className="h-3 w-3" /> : i + 1}</span>
              {s}
            </button>
          </li>
        ))}
      </ol>
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-surface">
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>

      <div className="space-y-5 rounded-3xl border border-line p-5 sm:p-8">
        <h2 className="text-xl font-extrabold">
          Langkah {step + 1}: {STEPS[step]}
        </h2>

        {step === 0 && (
          <>
            <label className={lbl}>
              Nama villa
              <input className={input} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Contoh: Villa Kebun Apel Bumiaji" maxLength={100} />
            </label>
            <label className={lbl}>
              Deskripsi singkat
              <textarea className={`${input} min-h-32`} value={d.description} onChange={(e) => set("description", e.target.value)} placeholder="Suasana, view, cocok untuk siapa, jarak ke tempat wisata…" maxLength={3000} />
            </label>
            <fieldset>
              <legend className={lbl}>Kamu sebagai</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[["owner", "Pemilik villa"], ["manager", "Pengelola / penjaga"]].map(([v, l]) => (
                  <button key={v} type="button" onClick={() => set("relation", v as "owner" | "manager")} className={cn("rounded-xl border px-3 py-3 text-sm font-semibold", d.relation === v ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line")}>
                    {l}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 1 && (
          <>
            <fieldset>
              <legend className={lbl}>Kecamatan</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {siteConfig.areas.map((a) => (
                  <button key={a.value} type="button" onClick={() => set("area", a.value)} className={cn("rounded-xl border px-2 py-3 text-sm font-semibold", d.area === a.value ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line")}>
                    {a.label.replace("Kec. ", "")}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className={lbl}>
              Desa / kelurahan
              <input className={input} value={d.village} onChange={(e) => set("village", e.target.value)} placeholder="Contoh: Tulungrejo" />
            </label>
            <label className={lbl}>
              Alamat lengkap
              <textarea className={input} value={d.address} onChange={(e) => set("address", e.target.value)} placeholder="Jalan, nomor, RT/RW, patokan" />
              <span className="mt-1 block text-xs font-normal text-muted">Alamat lengkap hanya dilihat admin. Tamu melihat desa dan titik perkiraan.</span>
            </label>
            <div>
              <p className={lbl}>Titik lokasi (opsional)</p>
              <p className="mb-2 text-xs text-muted">Kalau kamu sedang di villa, tekan tombol di bawah. Bisa juga diisi tim kami saat survei.</p>
              <button type="button" onClick={locate} className="inline-flex items-center gap-2 rounded-full border border-ink px-4 py-2 text-sm font-semibold">
                <LocateFixed className="h-4 w-4" /> Pakai lokasi saya sekarang
              </button>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <input className={input} value={d.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="Latitude (-7.8…)" inputMode="decimal" />
                <input className={input} value={d.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="Longitude (112.5…)" inputMode="decimal" />
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <label className={lbl}>Maks. tamu<input className={input} inputMode="numeric" value={d.capacity} onChange={(e) => set("capacity", e.target.value)} placeholder="20" /></label>
              <label className={lbl}>Kamar tidur<input className={input} inputMode="numeric" value={d.bedrooms} onChange={(e) => set("bedrooms", e.target.value)} placeholder="4" /></label>
              <label className={lbl}>Kamar mandi<input className={input} inputMode="numeric" value={d.bathrooms} onChange={(e) => set("bathrooms", e.target.value)} placeholder="3" /></label>
            </div>
            <div>
              <p className={cn(lbl, "mb-2")}>Cara sewa & harga</p>
              <RentalModeSwitches
                mode={d.rental_mode}
                onChange={(m) => set("rental_mode", m)}
                nightly={
                  <div className="grid grid-cols-2 gap-3">
                    <label className={lbl}>Harga/malam (Sen–Kam)<input className={input} inputMode="numeric" value={d.price_weekday} onChange={(e) => set("price_weekday", e.target.value)} placeholder="1500000" /></label>
                    <label className={lbl}>Harga/malam (Jum–Sab)<input className={input} inputMode="numeric" value={d.price_weekend} onChange={(e) => set("price_weekend", e.target.value)} placeholder="Sama jika kosong" /></label>
                  </div>
                }
                hourly={
                  <div className="grid grid-cols-2 gap-3">
                    <label className={lbl}>Harga per jam<input className={input} inputMode="numeric" value={d.price_hourly} onChange={(e) => set("price_hourly", e.target.value)} placeholder="150000" /></label>
                    <label className={lbl}>Minimal sewa (jam)<input className={input} inputMode="numeric" value={d.min_hours} onChange={(e) => set("min_hours", e.target.value)} /></label>
                  </div>
                }
              />
            </div>
            <p className="text-xs text-muted">Harga musim ramai bisa diatur nanti dari dashboard (harga khusus).</p>
          </>
        )}

        {step === 3 && (
          <>
            <p className="text-sm text-muted">Pilih semua yang tersedia di villa.</p>
            <div className="flex flex-wrap gap-2">
              {facilities.map((f) => {
                const on = d.facilities.includes(f.id);
                return (
                  <button key={f.id} type="button" aria-pressed={on} onClick={() => set("facilities", on ? d.facilities.filter((x) => x !== f.id) : [...d.facilities, f.id])} className={cn("rounded-xl border px-3.5 py-2 text-sm font-medium", on ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line")}>
                    {on && <Check className="mr-1 inline h-3.5 w-3.5" />}
                    {f.name}
                  </button>
                );
              })}
            </div>
            <CustomFacilities
              items={d.custom_facilities}
              onChange={(v) => set("custom_facilities", v)}
              standard={facilities}
              onStandard={(id) => setD((p) => (p.facilities.includes(id) ? p : { ...p, facilities: [...p.facilities, id] }))}
            />
            <label className={lbl}>
              Aturan villa (opsional)
              <textarea className={input} value={d.rules} onChange={(e) => set("rules", e.target.value)} placeholder="Check-in 14.00, check-out 12.00, tidak boleh pesta sampai larut, dll." />
            </label>
          </>
        )}

        {step === 4 && (
          <>
            <label className={lbl}>
              Nomor WhatsApp untuk tamu
              <input className={input} inputMode="tel" value={d.wa_number} onChange={(e) => set("wa_number", e.target.value)} placeholder="081234567890" />
              <span className="mt-1 block text-xs font-normal text-muted">Tidak ditampilkan di halaman. Tamu baru melihatnya setelah mengisi form booking.</span>
            </label>
            <div className="space-y-3">
              <p className={lbl}>Dokumen verifikasi</p>
              <p className="-mt-2 text-xs text-muted">Hanya bisa dibuka admin. Foto KTP & selfie dihapus 30 hari setelah verifikasi.</p>
              {DOCS.map((doc) => (
                <label key={doc.type} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-line p-4 hover:border-brand-600">
                  <FileUp className="h-6 w-6 shrink-0 text-brand-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{doc.label}</span>
                    <span className="block truncate text-xs text-muted">{files[doc.type]?.name ?? doc.hint}</span>
                  </span>
                  {files[doc.type] && <Check className="h-5 w-5 text-brand-600" />}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      if (f && f.size > 8 * 1024 * 1024) {
                        setError("Ukuran file maksimal 8 MB.");
                        return;
                      }
                      setFiles((p) => ({ ...p, [doc.type]: f }));
                    }}
                  />
                </label>
              ))}
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <dl className="divide-y divide-line rounded-2xl border border-line text-sm">
              {[
                ["Nama", d.name],
                ["Sebagai", d.relation === "owner" ? "Pemilik" : "Pengelola"],
                ["Lokasi", [d.village, siteConfig.areas.find((a) => a.value === d.area)?.label].filter(Boolean).join(", ")],
                ["Kapasitas", `${d.capacity} tamu · ${d.bedrooms || 1} kamar · ${d.bathrooms || 1} kamar mandi`],
                ["Harga", [d.rental_mode !== "hourly" && `Rp${Number(d.price_weekday || 0).toLocaleString("id-ID")}/malam`, d.rental_mode !== "nightly" && `Rp${Number(d.price_hourly || 0).toLocaleString("id-ID")}/jam`].filter(Boolean).join(" · ")],
                ["Fasilitas", `${d.facilities.length + d.custom_facilities.length} dipilih`],
                ["WhatsApp", d.wa_number],
                ["Dokumen", DOCS.filter((x) => files[x.type]).map((x) => x.label).join(", ") || "-"],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-4 px-4 py-3">
                  <dt className="w-24 shrink-0 text-muted">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
              <p className="font-bold">Setelah dikirim:</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                <li>Kamu diarahkan ke halaman villa untuk menambah foto.</li>
                <li>Admin memeriksa dokumen & lokasi (biasanya 1–2 hari kerja).</li>
                <li>Villa tayang dan trial gratis dimulai.</li>
              </ol>
            </div>
          </>
        )}

        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

        <div className="flex items-center justify-between gap-3 pt-2">
          <button type="button" onClick={() => { setError(null); setStep((s) => Math.max(0, s - 1)); }} disabled={step === 0 || pending} className="inline-flex items-center gap-1 rounded-full px-4 py-3 font-semibold underline disabled:invisible">
            <ChevronLeft className="h-4 w-4" /> Kembali
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={next} className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700">
              Lanjut <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={pending} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
              {pending && <Loader2 className="h-4 w-4 animate-spin" />} {pending ? status : "Kirim pengajuan"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
