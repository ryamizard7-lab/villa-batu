"use client";

import { useState } from "react";
import { CheckCircle2, ImagePlus, Loader2, X } from "lucide-react";
import { compressImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { sendToAnalytics, sessionId, visitorId } from "@/lib/tracking";

const CATEGORIES = [
  ["listing", "Info listing tidak benar"],
  ["fraud", "Dugaan penipuan"],
  ["mismatch", "Villa tidak sesuai foto/deskripsi"],
  ["dp_dispute", "Sengketa DP / pembatalan"],
  ["other", "Lainnya"],
] as const;

export function ReportForm({ villaId, villaName }: { villaId?: string; villaName?: string }) {
  const [category, setCategory] = useState<string>(villaId ? "listing" : "fraud");
  const [description, setDescription] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [note, setNote] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setState("error");
      return setMsg("Ceritakan kronologinya minimal 10 karakter.");
    }
    setState("busy");
    const sb = createClient();
    const { data, error: failed } = await sb.rpc("submit_report", {
      p_villa: villaId ?? null,
      p_category: category,
      p_description: description,
      p_contact: contact || null,
      p_session: sessionId(),
      p_fingerprint: visitorId(),
    });
    const res = data as { id?: string; error?: string } | null;
    if (failed || !res?.id) {
      setState("error");
      setMsg(
        res?.error === "rate_limited"
          ? "Batas laporan hari ini tercapai. Hubungi admin lewat WhatsApp bila mendesak."
          : res?.error === "invalid_description"
            ? "Ceritakan kronologinya minimal 10 karakter."
            : "Gagal mengirim laporan. Coba lagi.",
      );
      return;
    }
    let failedCount = 0;
    for (const f of files) {
      try {
        const { blob, ext } = await compressImage(f);
        const up = await sb.storage.from("report-evidence").upload(`${res.id}/${crypto.randomUUID()}.${ext}`, blob, { contentType: blob.type });
        if (up.error) failedCount++;
      } catch {
        failedCount++;
      }
    }
    if (failedCount) setNote(`${failedCount} gambar gagal terunggah. Simpan gambarnya untuk dikirim ke admin bila diminta.`);
    sendToAnalytics("lapor_listing", { villa_id: villaId, kategori: category });
    setState("done");
  }

  if (state === "done") {
    return (
      <div className="flex items-start gap-3 rounded-card bg-brand-50 p-5 text-brand-900">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-bold">Laporan terkirim</p>
          <p className="text-sm">Admin akan meninjau dalam 1 × 24 jam. Bila kamu mengisi kontak, kami akan menghubungimu.</p>
          {note && <p className="mt-1 text-sm text-accent-700">{note}</p>}
        </div>
      </div>
    );
  }

  const input = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base font-normal outline-none focus:border-brand-600 sm:text-sm";
  return (
    <form onSubmit={submit} className="space-y-4">
      {villaName && <p className="text-sm text-muted">Villa: <b className="text-ink">{villaName}</b></p>}
      <label className="block text-sm font-semibold">
        Kategori
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={input}>
          {CATEGORIES.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-semibold">
        Kronologi
        <textarea required minLength={10} maxLength={3000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className={input} placeholder={villaId ? "Ceritakan apa yang terjadi" : "Sebutkan nama villanya, lalu ceritakan apa yang terjadi"} />
      </label>
      <label className="block text-sm font-semibold">
        Kontak kamu <span className="font-normal text-muted">(opsional, WA atau email)</span>
        <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={100} className={input} />
      </label>
      <div>
        <p className="text-sm font-semibold">
          Bukti <span className="font-normal text-muted">(opsional, maks. 5 gambar: chat, bukti transfer, foto villa)</span>
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <span key={f.name + i} className="flex items-center gap-1 rounded-full bg-surface py-1 pl-3 pr-1 text-xs">
              <span className="max-w-40 truncate">{f.name}</span>
              <button type="button" onClick={() => setFiles((p) => p.filter((_, x) => x !== i))} aria-label={`Hapus ${f.name}`} className="grid h-7 min-h-0! w-7 place-items-center rounded-full hover:bg-line">
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
          {files.length < 5 && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-dashed border-ink/40 px-4 py-2 text-sm font-semibold hover:border-brand-600">
              <ImagePlus className="h-4 w-4" /> Tambah gambar
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  setFiles((p) => [...p, ...picked].slice(0, 5));
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      </div>
      {state === "error" && <p className="text-sm text-red-600" role="alert">{msg}</p>}
      <button type="submit" disabled={state === "busy"} className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-white disabled:opacity-50">
        {state === "busy" && <Loader2 className="h-4 w-4 animate-spin" />} Kirim laporan
      </button>
      <p className="text-xs text-muted">Laporan tidak langsung menurunkan listing. Admin memeriksa bukti lebih dulu.</p>
    </form>
  );
}
