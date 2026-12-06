"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    const { error } = await createClient().rpc("submit_report", {
      p_villa: villaId ?? null,
      p_category: category,
      p_description: description,
      p_contact: contact || null,
      p_session: sessionId(),
      p_fingerprint: visitorId(),
    });
    if (error) {
      setState("error");
      setMsg(
        error.message === "rate_limited"
          ? "Batas laporan hari ini tercapai. Hubungi admin lewat WhatsApp bila mendesak."
          : error.message === "invalid_description"
            ? "Ceritakan kronologinya minimal 10 karakter."
            : "Gagal mengirim laporan. Coba lagi.",
      );
      return;
    }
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
        </div>
      </div>
    );
  }

  const input = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-sm outline-none focus:border-brand-600";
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
        <textarea required minLength={10} maxLength={3000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className={input} placeholder="Ceritakan apa yang terjadi" />
      </label>
      <label className="block text-sm font-semibold">
        Kontak kamu <span className="font-normal text-muted">(opsional, WA atau email)</span>
        <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={100} className={input} />
      </label>
      {state === "error" && <p className="text-sm text-red-600" role="alert">{msg}</p>}
      <button type="submit" disabled={state === "busy"} className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-white disabled:opacity-50">
        {state === "busy" && <Loader2 className="h-4 w-4 animate-spin" />} Kirim laporan
      </button>
      <p className="text-xs text-muted">Laporan tidak langsung menurunkan listing. Admin memeriksa bukti lebih dulu.</p>
    </form>
  );
}
