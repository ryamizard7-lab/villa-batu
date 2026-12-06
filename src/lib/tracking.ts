"use client";

import { createClient } from "./supabase/client";

/**
 * Pelacakan anonim (FR-08, FR-27). Tidak ada data pribadi:
 * visitor_id = ID acak di localStorage, session_id = ID acak per tab/sesi.
 * Kegagalan pencatatan tidak boleh mengganggu halaman.
 */
const VISITOR_KEY = "vb_vid";
const SESSION_KEY = "vb_sid";
const UTM_KEY = "vb_utm";
const SOURCE_KEY = "vb_src";

function rid() {
  return crypto.randomUUID().replace(/-/g, "");
}

export function isBot() {
  if (typeof navigator === "undefined") return true;
  return navigator.webdriver || /bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(navigator.userAgent);
}

export function visitorId() {
  let v = localStorage.getItem(VISITOR_KEY);
  if (!v) localStorage.setItem(VISITOR_KEY, (v = rid()));
  return v;
}

export function sessionId() {
  let s = sessionStorage.getItem(SESSION_KEY);
  if (!s) sessionStorage.setItem(SESSION_KEY, (s = rid()));
  return s;
}

export function device() {
  const w = window.innerWidth;
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua) || (w >= 768 && w < 1024 && "ontouchstart" in window)) return "tablet";
  if (/Mobi|Android|iPhone/i.test(ua) || w < 768) return "mobile";
  return "desktop";
}

/** Simpan UTM & sumber kunjungan pertama di sesi ini. */
export function captureAttribution() {
  if (sessionStorage.getItem(SOURCE_KEY)) return;
  const p = new URLSearchParams(location.search);
  const utm: Record<string, string> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = p.get(k);
    if (v) utm[k.replace("utm_", "")] = v.slice(0, 100);
  }
  let source = "direct";
  const ref = document.referrer;
  if (utm.source || p.get("fbclid") || p.get("gclid")) {
    const s = (utm.source ?? "").toLowerCase();
    const paid = /cpc|paid|ads/.test((utm.medium ?? "").toLowerCase()) || p.get("gclid") || p.get("fbclid");
    source = paid ? "ads" : /ig|instagram/.test(s) ? "instagram" : /fb|facebook/.test(s) ? "facebook" : /google/.test(s) ? "google" : s || "lainnya";
  } else if (ref && !ref.includes(location.host)) {
    source = /google\./.test(ref) ? "google" : /instagram/.test(ref) ? "instagram" : /facebook|fb\./.test(ref) ? "facebook" : "lainnya";
  }
  sessionStorage.setItem(SOURCE_KEY, source);
  if (Object.keys(utm).length) sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));
}

export function attribution() {
  const utmRaw = sessionStorage.getItem(UTM_KEY);
  return {
    source: sessionStorage.getItem(SOURCE_KEY) ?? "direct",
    utm: utmRaw ? (JSON.parse(utmRaw) as Record<string, string>) : null,
  };
}

type EventType = "lihat_detail" | "klik_wa" | "pilih_tanggal" | "buka_wa" | "search";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

export function sendToAnalytics(name: string, props: Record<string, unknown> = {}) {
  try {
    window.gtag?.("event", name, props);
  } catch {}
}

const recent = new Map<string, number>();

export async function track(type: EventType, villaId?: string, props?: Record<string, unknown>) {
  if (isBot()) return;
  // Cegah kiriman ganda dari efek yang terpanggil dua kali (mis. StrictMode).
  const key = type + (villaId ?? "") + JSON.stringify(props ?? {});
  const now = Date.now();
  if ((recent.get(key) ?? 0) > now - 3000) return;
  recent.set(key, now);
  try {
    const { source, utm } = attribution();
    sendToAnalytics(type, { villa_id: villaId, ...props });
    await createClient().rpc("track_event", {
      p_type: type,
      p_villa: villaId ?? null,
      p_visitor: visitorId(),
      p_session: sessionId(),
      p_device: device(),
      p_source: source,
      p_utm: utm,
      p_props: props ?? null,
    });
  } catch {
    // diam: statistik tidak boleh mengganggu turis
  }
}
