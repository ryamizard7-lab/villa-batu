"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Provider = "google" | "facebook";

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
      <path fill="#fff" d="m16.7 15.5.5-3.5h-3.4V9.8c0-1 .5-1.9 2-1.9h1.5v-3s-1.4-.2-2.7-.2c-2.8 0-4.5 1.7-4.5 4.7V12h-3v3.5h3v8.4a12 12 0 0 0 3.8 0v-8.4z" />
    </svg>
  );
}

const LABEL: Record<Provider, string> = { google: "Google", facebook: "Facebook" };

/** Tombol masuk/daftar pakai Google & Facebook. Provider yang belum diaktifkan di Supabase ditandai. */
export function SocialLogin({ next, verb = "Masuk" }: { next?: string; verb?: string }) {
  const [enabled, setEnabled] = useState<Record<string, boolean> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    })
      .then((r) => r.json())
      .then((j) => setEnabled(j.external ?? {}))
      .catch(() => setEnabled({}));
  }, []);

  async function go(p: Provider) {
    setMsg(null);
    if (enabled && !enabled[p]) {
      setMsg(`${verb} dengan ${LABEL[p]} segera hadir. Untuk sekarang pakai email dulu ya.`);
      return;
    }
    const { error } = await createClient().auth.signInWithOAuth({
      provider: p,
      options: { redirectTo: `${location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}` },
    });
    if (error) setMsg(`${verb} dengan ${LABEL[p]} gagal. Coba lagi.`);
  }

  const btn = "flex w-full items-center justify-center gap-3 rounded-full border border-line bg-white py-3 font-semibold transition hover:bg-surface";
  return (
    <div className="space-y-2">
      <button type="button" onClick={() => go("google")} className={btn}>
        <GoogleLogo /> {verb} dengan Google
      </button>
      {enabled?.facebook && (
        <button type="button" onClick={() => go("facebook")} className={btn}>
          <FacebookLogo /> {verb} dengan Facebook
        </button>
      )}
      {msg && <p className="rounded-xl bg-accent-50 p-3 text-sm text-accent-700" role="status">{msg}</p>}
    </div>
  );
}
