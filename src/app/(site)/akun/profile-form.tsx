"use client";

import { useState, useTransition } from "react";
import { saveProfile } from "./actions";

export function ProfileForm({ name, wa, email }: { name: string; wa: string; email: string }) {
  const [n, setN] = useState(name);
  const [w, setW] = useState(wa);
  const [res, setRes] = useState<{ ok?: string; error?: string }>({});
  const [pending, start] = useTransition();
  const input = "mt-1 w-full rounded-xl border border-line px-3 py-3 text-base font-normal outline-none focus:border-brand-600";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setRes(await saveProfile(n, w)));
      }}
      className="space-y-4"
    >
      <label className="block text-sm font-semibold">Nama lengkap<input className={input} value={n} onChange={(e) => setN(e.target.value)} autoComplete="name" maxLength={80} required /></label>
      <label className="block text-sm font-semibold">Nomor WhatsApp pribadi (opsional)
        <input className={input} value={w} onChange={(e) => setW(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="081234567890" />
        <span className="mt-1 block text-xs font-normal text-muted">Hanya dipakai admin untuk menghubungimu.</span>
      </label>
      <p className="text-sm text-muted">Email: <b className="text-ink">{email}</b></p>
      <button disabled={pending} className="rounded-full bg-brand-600 px-6 py-3 font-semibold text-white disabled:opacity-60">Simpan profil</button>
      {(res.error || res.ok) && <p className={`text-sm ${res.error ? "text-red-600" : "text-brand-800"}`} role="status">{res.error ?? res.ok}</p>}
    </form>
  );
}
