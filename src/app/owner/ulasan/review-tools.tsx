"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Loader2, MessageCircle } from "lucide-react";
import { siteConfig } from "@/config/site";
import { addDays, todayWIB } from "@/lib/format";
import { createReviewInvite, replyReview } from "../actions";

const input = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base font-normal outline-none focus:border-brand-600 sm:text-sm";

export function ShareInvite({ token, villa, guest }: { token: string; villa: string; guest: string }) {
  const [copied, setCopied] = useState(false);
  const link = () => `${location.origin}/ulasan/${token}`;
  return (
    <span className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => {
          const text = `Halo ${guest}, terima kasih sudah menginap di ${villa}. Boleh minta waktu 1 menit untuk menulis ulasan di ${siteConfig.name}? ${link()}`;
          window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        }}
        className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
      >
        <MessageCircle className="h-4 w-4" /> Kirim via WA
      </button>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(link());
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Tersalin" : "Salin link"}
      </button>
    </span>
  );
}

export function InviteForm({ villas }: { villas: { id: string; name: string }[] }) {
  const today = todayWIB();
  const [villa, setVilla] = useState(villas[0].id);
  const [date, setDate] = useState(addDays(today, -1));
  const [guest, setGuest] = useState("");
  const [made, setMade] = useState<{ token: string; villa: string; guest: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setErr(null);
        start(async () => {
          const r = await createReviewInvite(villa, date, guest);
          if (!r.token) return setErr(r.error ?? "Gagal membuat link.");
          setMade({ token: r.token, villa: villas.find((v) => v.id === villa)?.name ?? "", guest });
          setGuest("");
        });
      }}
      className="space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-semibold">Villa
          <select value={villa} onChange={(e) => setVilla(e.target.value)} className={input}>
            {villas.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Tanggal menginap
          <input type="date" required max={today} min={addDays(today, -180)} value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </label>
        <label className="text-sm font-semibold">Nama tamu
          <input required minLength={2} maxLength={60} value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Misal: Bu Dina" className={input} />
        </label>
      </div>
      <button disabled={pending} className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} Buat link ulasan
      </button>
      {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
      {made && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 p-4 text-sm text-brand-900" role="status">
          <span>Link untuk <b>{made.guest}</b> sudah jadi. Kirim ke tamunya:</span>
          <ShareInvite {...made} />
        </div>
      )}
    </form>
  );
}

export function ReplyForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-brand-700 underline">Balas</button>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setErr((await replyReview(id, text)).error ?? null));
      }}
      className="space-y-2"
    >
      <textarea autoFocus required minLength={2} maxLength={600} rows={3} value={text} onChange={(e) => setText(e.target.value)} className={input} aria-label="Balasan" />
      <p className="text-xs text-muted">Balasan hanya bisa dikirim sekali dan tampil ke semua orang.</p>
      <button disabled={pending} className="rounded-full bg-brand-600 px-5 text-sm font-semibold text-white disabled:opacity-60">Kirim balasan</button>
      {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
    </form>
  );
}
