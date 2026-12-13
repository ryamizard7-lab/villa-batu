"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { visitorId } from "@/lib/tracking";
import { cn } from "@/lib/format";

const ERR: Record<string, string> = {
  rating: "Pilih jumlah bintang dulu.",
  name: "Isi nama kamu (minimal 2 huruf).",
  body: "Ulasan maksimal 1000 huruf.",
  used: "Link ini sudah pernah dipakai.",
  expired: "Link ini sudah kedaluwarsa.",
};
const WORD = ["", "Buruk", "Kurang", "Cukup", "Bagus", "Sangat bagus"];

export function ReviewForm({ token }: { token: string }) {
  const [rating, setRating] = useState(0);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const input = "mt-1 w-full rounded-xl border border-line px-3 py-3 text-base font-normal outline-none focus:border-brand-600";

  if (state === "done")
    return (
      <div className="rounded-3xl bg-brand-50 p-6 text-brand-900" role="status">
        <CheckCircle2 className="mb-2 h-8 w-8" />
        <p className="text-lg font-bold">Terima kasih, ulasanmu sudah terkirim!</p>
        <p className="mt-1 text-sm">Biasanya langsung tampil di halaman villa. Sebagian ulasan dicek admin dulu.</p>
      </div>
    );

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!rating) return setErr(ERR.rating);
        setErr(null);
        setState("busy");
        const { data, error } = await createClient().rpc("submit_review", { p_token: token, p_rating: rating, p_name: name, p_body: body, p_visitor: visitorId() });
        const res = data as { ok?: boolean; error?: string } | null;
        if (error || !res?.ok) {
          setErr(ERR[res?.error ?? ""] ?? "Gagal mengirim. Coba lagi.");
          return setState("idle");
        }
        setState("done");
      }}
      className="space-y-5 rounded-3xl border border-line p-5 sm:p-6"
    >
      <fieldset>
        <legend className="text-sm font-semibold">Penilaian</legend>
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer rounded-lg p-1 has-focus-visible:ring-2 has-focus-visible:ring-brand-600">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${n} bintang, ${WORD[n]}`} />
              <Star className={cn("h-9 w-9", n <= rating ? "fill-accent-400 text-accent-400" : "text-line")} />
            </label>
          ))}
          <span className="ml-2 text-sm font-semibold">{WORD[rating]}</span>
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">Nama kamu
        <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required minLength={2} autoComplete="name" />
        <span className="mt-1 block text-xs font-normal text-muted">Yang tampil hanya nama depan dan inisial, misalnya Dina S.</span>
      </label>
      <label className="block text-sm font-semibold">Ceritakan pengalamanmu (opsional)
        <textarea className={input} rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="Kebersihan, kesesuaian foto, pelayanan owner, suasana…" />
        <span className="mt-1 block text-right text-xs font-normal text-muted">{body.length}/1000</span>
      </label>
      {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
      <button disabled={state === "busy"} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
        {state === "busy" && <Loader2 className="h-4 w-4 animate-spin" />} Kirim ulasan
      </button>
    </form>
  );
}
