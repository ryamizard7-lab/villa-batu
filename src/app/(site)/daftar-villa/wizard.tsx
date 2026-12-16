"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, FileUp, Loader2 } from "lucide-react";
import { CustomFacilities } from "@/components/custom-facilities";
import { PriceInput } from "@/components/price-input";
import { RentalModeSwitches } from "@/components/rental-mode-switches";
import { siteConfig } from "@/config/site";
import { cn, rupiah } from "@/lib/format";
import { normalizeWa } from "@/lib/wa";
import { createClient } from "@/lib/supabase/client";
import type { Facility } from "@/lib/types";
import { KtpCapture } from "@/components/ktp-capture";
import { EMPTY_KTP } from "@/lib/ktp";
import { submitRegistration, type RegistrationInput } from "./actions";

const LocationPicker = dynamic(() => import("@/components/location-picker").then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-2xl bg-surface" />,
});

export type PackageOption = { id: string; name: string; price_monthly: number; max_villas: number; max_photos: number; trial_days: number };

const DRAFT = "daftar-villa";
const MIME: Record<string, string> = { pdf: "application/pdf", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif" };
const STEPS = ["Data villa", "Lokasi", "Harga & kapasitas", "Fasilitas", "Kontak & dokumen", "Cek & kirim"];

type Doc = { type: string; label: string; hint: string };
const docsFor = (relation: string): Doc[] => [
  { type: "ktp", label: "Foto KTP", hint: "Wajib · tulisan terbaca jelas" },
  relation === "manager"
    ? { type: "power_of_attorney", label: "Surat kuasa dari pemilik", hint: "Wajib untuk pengelola" }
    : { type: "ownership", label: "Bukti kepemilikan", hint: "Wajib · SHM, PBB, atau perjanjian sewa" },
];

const EMPTY: RegistrationInput = {
  name: "", area: "", village: "", address: "", latitude: "", longitude: "", description: "",
  rental_mode: "nightly", capacity: "", bedrooms: "", bathrooms: "", price_weekday: "", price_weekend: "",
  price_hourly: "", min_hours: "3", facilities: [], custom_facilities: [], wa_number: "", relation: "owner", rules: "",
  nik: "", ktp: EMPTY_KTP, bank_account_name: "", nib_number: "", package_id: "", agree: false,
};

export function RegistrationWizard({ facilities, userId, packages }: { facilities: Facility[]; userId: string; packages: PackageOption[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<RegistrationInput>({ ...EMPTY, package_id: packages[0]?.id ?? "" });
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const docs = docsFor(d.relation);

  // Isian tidak hilang bila halaman termuat ulang. NIK dan persetujuan sengaja tidak disimpan.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage hanya ada di browser
      if (saved) setD((p) => ({ ...p, ...saved, package_id: packages.some((x) => x.id === saved.package_id) ? saved.package_id : p.package_id, nik: "", ktp: EMPTY_KTP, agree: false }));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- draf hanya dibaca sekali
  }, []);
  useEffect(() => {
    if (d.name) sessionStorage.setItem(DRAFT, JSON.stringify({ ...d, nik: "", ktp: EMPTY_KTP, agree: false }));
  }, [d]);

  const set = <K extends keyof RegistrationInput>(k: K, v: RegistrationInput[K]) => setD((p) => ({ ...p, [k]: v }));
  const input = "mt-1 w-full rounded-xl border border-line px-3 py-3 text-base outline-none focus:border-brand-600";
  const lbl = "block text-sm font-semibold";

  function check(s: number): string | null {
    if (s === 0 && d.name.trim().length < 3) return "Isi nama villa (minimal 3 huruf).";
    if (s === 1) {
      if (!d.area) return "Pilih kecamatan villa.";
      if (d.address.trim().length < 5) return "Isi alamat lengkap villa.";
      if (!d.latitude || !d.longitude) return "Pilih titik villa di peta.";
    }
    if (s === 2) {
      if (!Number(d.capacity)) return "Isi kapasitas tamu.";
      if (d.rental_mode !== "hourly" && !Number(d.price_weekday)) return "Isi harga per malam.";
      if (d.rental_mode !== "nightly" && !Number(d.price_hourly)) return "Isi harga per jam.";
      if (d.rental_mode !== "nightly" && Number(d.min_hours) > 14) return "Minimal sewa per jam paling lama 14 jam (jam buka awal 08.00 sampai 22.00).";
    }
    if (s === 4) {
      if (!normalizeWa(d.wa_number)) return "Nomor WhatsApp tidak valid. Contoh: 081234567890.";
      if (!files.ktp) return "Ambil foto KTP dulu.";
      if (!/^\d{16}$/.test(d.ktp.nik)) return "NIK harus 16 angka. Cek lagi hasil bacaan KTP.";
      if (d.ktp.nama.trim().length < 3) return "Isi nama sesuai KTP.";
      if (d.bank_account_name.trim().length < 3) return "Isi nama pemilik rekening.";
      const missing = docs.find((x) => !files[x.type]);
      if (missing) return `Dokumen belum diunggah: ${missing.label}.`;
    }
    if (s === 5 && !d.agree) return "Setujui Syarat & Ketentuan dan Kebijakan Privasi dulu.";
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

  function submit() {
    for (let s = 0; s < STEPS.length; s++) {
      const e = check(s);
      if (e) {
        setError(e);
        setStep(s);
        return;
      }
    }
    setError(null);
    start(async () => {
      // Dokumen diunggah dulu; pengajuan baru tersimpan bila semuanya berhasil.
      const sb = createClient();
      const sent = { ...uploaded };
      for (const doc of docs) {
        const f = files[doc.type]!;
        if (sent[doc.type]) continue;
        setStatus(`Mengunggah ${doc.label}…`);
        const ext = (f.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = `${userId}/${doc.type}-${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from("verification-docs").upload(path, f, { contentType: f.type || MIME[ext] || "image/jpeg" });
        if (up.error) {
          setUploaded(sent);
          setError(`${doc.label} gagal diunggah. Pakai JPG, PNG, atau PDF lalu coba lagi.`);
          setStatus(null);
          return;
        }
        sent[doc.type] = path;
      }
      setUploaded(sent);
      setStatus("Menyimpan data villa…");
      const res = await submitRegistration(d, docs.map((x) => ({ type: x.type, path: sent[x.type] })));
      if (!res.id) {
        setError(res.error ?? "Gagal menyimpan.");
        setStatus(null);
        return;
      }
      sessionStorage.removeItem(DRAFT);
      router.push(`/owner/villa/${res.id}?pesan=${encodeURIComponent("Pengajuan terkirim! Sekarang tambahkan minimal 3 foto villa supaya bisa di-ACC.")}`);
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
              onClick={() => { setError(null); setStep(i); }}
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
              <input className={input} value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Contoh: Villa Kebun Apel Bumiaji" maxLength={80} />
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
              <p className={cn(lbl, "mb-2")}>Titik villa di peta</p>
              <LocationPicker lat={d.latitude} lng={d.longitude} onChange={(latitude, longitude) => setD((p) => ({ ...p, latitude, longitude }))} />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <label className={lbl}>Maks. tamu<input className={input} inputMode="numeric" value={d.capacity} onChange={(e) => set("capacity", e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="20" /></label>
              <label className={lbl}>Kamar tidur<input className={input} inputMode="numeric" value={d.bedrooms} onChange={(e) => set("bedrooms", e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="4" /></label>
              <label className={lbl}>Kamar mandi<input className={input} inputMode="numeric" value={d.bathrooms} onChange={(e) => set("bathrooms", e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="3" /></label>
            </div>
            <div>
              <p className={cn(lbl, "mb-2")}>Cara sewa & harga</p>
              <RentalModeSwitches
                mode={d.rental_mode}
                onChange={(m) => set("rental_mode", m)}
                nightly={
                  <div className="grid grid-cols-2 gap-3">
                    <label className={lbl}>Minggu–Kamis / malam<PriceInput className={input} value={d.price_weekday} onChange={(v) => set("price_weekday", v)} placeholder="1.500.000" /></label>
                    <label className={lbl}>Jumat–Sabtu / malam<PriceInput className={input} value={d.price_weekend} onChange={(v) => set("price_weekend", v)} placeholder="Sama jika kosong" /></label>
                  </div>
                }
                hourly={
                  <div className="grid grid-cols-2 gap-3">
                    <label className={lbl}>Harga per jam<PriceInput className={input} value={d.price_hourly} onChange={(v) => set("price_hourly", v)} placeholder="150.000" /></label>
                    <label className={lbl}>Minimal sewa (jam)<input className={input} inputMode="numeric" value={d.min_hours} onChange={(e) => set("min_hours", e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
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
            <label className={lbl}>
              Nama pemilik rekening
              <input className={input} value={d.bank_account_name} onChange={(e) => set("bank_account_name", e.target.value)} placeholder="Nama di rekening tempat tamu transfer" maxLength={80} />
              <span className="mt-1 block text-xs font-normal text-muted">Ditampilkan ke tamu supaya mereka tidak salah transfer. Nomor rekening tidak kami minta.</span>
            </label>
            <label className={lbl}>
              NIB (opsional)
              <input className={input} value={d.nib_number} onChange={(e) => set("nib_number", e.target.value)} placeholder="Kosongkan bila belum punya" maxLength={40} />
              <span className="mt-1 block text-xs font-normal text-muted">Tidak wajib. Kalau diisi dan cocok, villamu mendapat tanda &ldquo;Berizin&rdquo;.</span>
            </label>
            <div className="space-y-3">
              <KtpCapture
                file={files.ktp ?? null}
                data={d.ktp}
                onFile={(f) => {
                  setFiles((p) => ({ ...p, ktp: f }));
                  setUploaded((p) => ({ ...p, ktp: "" }));
                }}
                onData={(k) => setD((p) => ({ ...p, ktp: k, nik: k.nik }))}
              />
              <p className={lbl}>Dokumen lain</p>
              <p className="-mt-2 text-xs text-muted">Hanya bisa dibuka admin.</p>
              {docs.filter((doc) => doc.type !== "ktp").map((doc) => (
                <label key={doc.type} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-line p-4 hover:border-brand-600 has-focus-visible:ring-2 has-focus-visible:ring-brand-600">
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
                      setError(null);
                      setFiles((p) => ({ ...p, [doc.type]: f }));
                      setUploaded((p) => ({ ...p, [doc.type]: "" }));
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
                ["Kapasitas", `${d.capacity} tamu · ${d.bedrooms || 1} kamar tidur · ${d.bathrooms || 1} kamar mandi`],
                ["Harga", [d.rental_mode !== "hourly" && `${rupiah(Number(d.price_weekday))}/malam`, d.rental_mode !== "hourly" && Number(d.price_weekend) > 0 && `Jumat–Sabtu ${rupiah(Number(d.price_weekend))}`, d.rental_mode !== "nightly" && `${rupiah(Number(d.price_hourly))}/jam`].filter(Boolean).join(" · ")],
                ["Fasilitas", `${d.facilities.length + d.custom_facilities.length} dipilih`],
                ["WhatsApp", d.wa_number],
                ["Titik peta", `${d.latitude}, ${d.longitude}`],
                ["Nama di KTP", `${d.ktp.nama} · NIK ${d.ktp.nik}`],
                ["Rekening a.n.", d.bank_account_name],
                ["Dokumen", docs.filter((x) => files[x.type]).map((x) => x.label).join(", ") || "-"],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-4 px-4 py-3">
                  <dt className="w-24 shrink-0 text-muted">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {packages.length > 0 && (
              <fieldset>
                <legend className={lbl}>Pilih paket</legend>
                <p className="text-xs text-muted">Gratis selama masa coba. Pembayaran setelahnya lewat transfer ke admin, bukan di web.</p>
                <div className="mt-2 space-y-2">
                  {packages.map((p) => (
                    <button key={p.id} type="button" aria-pressed={d.package_id === p.id} onClick={() => set("package_id", p.id)} className={cn("flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm", d.package_id === p.id ? "border-brand-600 bg-brand-50" : "border-line")}>
                      <span>
                        <b>{p.name}</b>
                        <span className="block text-xs text-muted">{p.max_villas} villa · {p.max_photos} foto per villa · coba gratis {p.trial_days} hari</span>
                      </span>
                      <span className="shrink-0 font-bold">{rupiah(p.price_monthly)}/bln</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={d.agree} onChange={(e) => set("agree", e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
              <span>
                Data ini benar dan saya setuju dengan <Link href="/syarat" target="_blank" className="text-brand-700 underline">Syarat & Ketentuan</Link> serta{" "}
                <Link href="/privasi" target="_blank" className="text-brand-700 underline">Kebijakan Privasi</Link>.
              </span>
            </label>
            <div className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
              <p className="font-bold">Setelah dikirim:</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                <li>Kamu diarahkan ke halaman villa untuk menambah minimal 3 foto.</li>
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
