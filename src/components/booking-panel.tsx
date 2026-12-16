"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Loader2, MessageCircle } from "lucide-react";
import { AvailabilityCalendar } from "./availability-calendar";
import { createClient } from "@/lib/supabase/client";
import { attribution, device, sendToAnalytics, sessionId, track, visitorId } from "@/lib/tracking";
import { cn, daysBetween, formatDateID, isDate, rupiah, todayWIB } from "@/lib/format";
import { estimateHourly, estimateNightly } from "@/lib/pricing";
import type { BookedSlot, PublicVilla, SpecialPrice } from "@/lib/types";
import { siteConfig } from "@/config/site";

type Props = {
  villa: Pick<
    PublicVilla,
    "id" | "name" | "rental_mode" | "price_weekday" | "price_weekend" | "price_hourly" | "min_hours" | "open_time" | "close_time" | "capacity"
  >;
  booked: BookedSlot[];
  specials: SpecialPrice[];
  initial: { checkIn?: string; checkOut?: string; guests?: number; mode?: string };
};

const ERRORS: Record<string, string> = {
  rate_limited: "Terlalu banyak kiriman. Coba lagi nanti.",
  dates_taken: "Ada tanggal yang sudah terisi, coba tanggal lain.",
  villa_unavailable: "Villa ini sedang tidak menerima permintaan.",
  invalid_guests: "Jumlah tamu melebihi kapasitas villa.",
  invalid_dates: "Tanggal tidak valid.",
  invalid_hours: "Jam tidak valid.",
  below_min_hours: "Durasi kurang dari minimal sewa.",
  outside_hours: "Di luar jam operasional villa.",
};

function nowWIB() {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).format(new Date());
}

function hhmm(t: string | null | undefined, fallback: string) {
  return (t ?? fallback).slice(0, 5);
}

function hourList(open: string, close: string) {
  const out: string[] = [];
  for (let h = Number(open.slice(0, 2)); h <= Number(close.slice(0, 2)); h++) out.push(`${String(h).padStart(2, "0")}:00`);
  return out;
}

export function BookingPanel({ villa, booked, specials, initial }: Props) {
  const canNightly = villa.rental_mode !== "hourly";
  const canHourly = villa.rental_mode !== "nightly";
  const [mode, setMode] = useState<"nightly" | "hourly">(canNightly && !(canHourly && initial.mode === "hourly") ? "nightly" : "hourly");

  const fullDays = useMemo(() => new Set(booked.filter((b) => !b.start_time).map((b) => b.date)), [booked]);
  // Sewa per malam butuh sehari penuh, jadi tanggal yang sebagian jamnya terisi juga tidak bisa dipilih.
  const anyBooked = useMemo(() => new Set(booked.map((b) => b.date)), [booked]);
  const bookedNights = mode === "nightly" ? anyBooked : fullDays;

  const validInitial =
    isDate(initial.checkIn) && initial.checkIn >= todayWIB() && !bookedNights.has(initial.checkIn) ? initial.checkIn : null;
  const [start, setStart] = useState<string | null>(validInitial);
  const [end, setEnd] = useState<string | null>(
    mode === "nightly" && validInitial && isDate(initial.checkOut) && initial.checkOut > validInitial ? initial.checkOut : null,
  );
  const [hourStart, setHourStart] = useState("");
  const [hourEnd, setHourEnd] = useState("");
  const [arrival, setArrival] = useState("14:00");
  const [guests, setGuests] = useState(initial.guests && initial.guests <= villa.capacity ? String(initial.guests) : "");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState(false);

  const open = hhmm(villa.open_time, "08:00");
  const close = hhmm(villa.close_time, "22:00");
  const minHours = villa.min_hours ?? 1;

  // Slot jam terisi di tanggal terpilih
  const takenOnDay = useMemo(
    () => booked.filter((b) => b.date === start && b.start_time).map((b) => [hhmm(b.start_time, ""), hhmm(b.end_time, "")]),
    [booked, start],
  );
  const overlaps = (a: string, b: string) => takenOnDay.some(([s, e]) => s < b && e > a);
  const isPast = (h: string) => start === todayWIB() && h <= nowWIB();

  const rangeHasBooked =
    mode === "nightly" && start && end ? Array.from(bookedNights).some((d) => d >= start && d < end) : false;

  const hours = hourStart && hourEnd ? (Number(hourEnd.slice(0, 2)) - Number(hourStart.slice(0, 2))) : 0;

  const estimate = useMemo(() => {
    if (mode === "nightly" && start && end && !rangeHasBooked) {
      return estimateNightly(start, end, { weekday: villa.price_weekday, weekend: villa.price_weekend }, specials);
    }
    if (mode === "hourly" && start && hours > 0) {
      const e = estimateHourly(start, hours, villa.price_hourly, specials);
      return { total: e.total, nights: [] };
    }
    return null;
  }, [mode, start, end, rangeHasBooked, hours, villa, specials]);
  const overMax = mode === "nightly" && start && end ? daysBetween(start, end) > 30 : false;

  function onDates(s: string | null, e: string | null) {
    setStart(s);
    setEnd(e);
    setHourStart("");
    setHourEnd("");
    setError(null);
    if (mode === "nightly" && s && e) {
      const taken = Array.from(bookedNights).some((d) => d >= s && d < e);
      track("pilih_tanggal", villa.id, { check_in: s, check_out: e, tersedia: !taken, lama_malam: daysBetween(s, e) });
    }
  }

  const g = Number(guests);
  /** Hal pertama yang masih kurang; null berarti siap kirim. */
  const missing: string | null =
    mode === "nightly"
      ? !start
        ? "Pilih tanggal check-in dulu di kalender."
        : !end
          ? "Pilih tanggal check-out di kalender."
          : rangeHasBooked
            ? "Ada tanggal yang sudah terisi, coba tanggal lain."
            : overMax
              ? "Maksimal 30 malam sekali pesan."
              : null
      : !start
        ? "Pilih tanggal dulu di kalender."
        : !hourStart || !hourEnd
          ? "Pilih jam mulai dan jam selesai."
          : hours < minHours || overlaps(hourStart, hourEnd) || isPast(hourStart)
            ? "Jam itu tidak bisa dipakai, pilih jam lain."
            : null;
  const missingForm =
    missing ??
    (!Number.isInteger(g) || g < 1
      ? "Isi jumlah tamu."
      : g > villa.capacity
        ? `Maksimal ${villa.capacity} orang untuk villa ini.`
        : name.trim().length < 2
          ? "Isi nama pemesan (minimal 2 huruf)."
          : null);

  function buildMessage(code: string) {
    // "Villa Pinus" sudah diawali kata villa; jangan jadi "villa Villa Pinus".
    const villaLabel = /^villa\b/i.test(villa.name.trim()) ? villa.name.trim() : `villa ${villa.name.trim()}`;
    const nm = name.trim();
    const catatan = note.trim() || "-";
    if (mode === "nightly") {
      return `Hai, kami menemukan ${villaLabel} di ${siteConfig.name}. Kami ingin booking: check-in ${formatDateID(start!)}, check-out ${formatDateID(end!)}, ${arrival ? `perkiraan datang jam ${arrival}` : "jam datang menyusul"}, ${g} orang, atas nama ${nm}. Catatan: ${catatan}. Apakah tersedia? (Kode ${code})`;
    }
    return `Hai, kami menemukan ${villaLabel} di ${siteConfig.name}. Kami ingin booking per jam: tanggal ${formatDateID(start!)}, jam ${hourStart}–${hourEnd} (${hours} jam), ${g} orang, atas nama ${nm}. Catatan: ${catatan}. Apakah tersedia? (Kode ${code})`;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setHint(Boolean(missingForm));
    if (missingForm) return;
    setBusy(true);
    setError(null);
    track("klik_wa", villa.id);
    try {
      const { source, utm } = attribution();
      const { data: raw, error: rpcError } = await createClient().rpc("submit_booking", {
        p_villa: villa.id,
        p_mode: mode,
        p_check_in: start,
        p_check_out: mode === "nightly" ? end : null,
        p_start: mode === "hourly" ? hourStart : null,
        p_end: mode === "hourly" ? hourEnd : null,
        p_arrival: mode === "nightly" ? arrival || null : hourStart,
        p_guests: g,
        p_session: sessionId(),
        p_visitor: visitorId(),
        p_device: device(),
        p_source: source,
        p_utm: utm,
      });
      const data = raw as { wa?: string; code?: string; error?: string } | null;
      if (rpcError || !data?.wa) {
        setError(ERRORS[data?.error ?? ""] ?? "Gagal mengirim. Periksa koneksi lalu coba lagi.");
        setBusy(false);
        return;
      }
      sendToAnalytics("generate_lead", { villa_id: villa.id, mode });
      try {
        window.fbq?.("track", "Lead");
      } catch {}
      track("buka_wa", villa.id);
      const url = `https://wa.me/${data.wa}?text=${encodeURIComponent(buildMessage(data.code ?? "-"))}`;
      window.location.href = url;
      setTimeout(() => setBusy(false), 3000);
    } catch {
      setError("Gagal mengirim. Periksa koneksi lalu coba lagi.");
      setBusy(false);
    }
  }

  const inputCls = "w-full rounded-xl border border-line px-3 py-2.5 text-base outline-none sm:text-sm focus:border-brand-600";
  const price = mode === "hourly" ? villa.price_hourly : villa.price_weekday;

  return (
    <form id="booking" onSubmit={submit} noValidate className="scroll-mt-32 space-y-5 rounded-card border border-line bg-white p-5 shadow-float">
      <div>
        <p className="text-xl">
          <span className="font-extrabold">{rupiah(price)}</span>
          <span className="text-muted"> / {mode === "hourly" ? "jam" : "malam"}</span>
        </p>
        {mode === "nightly" && villa.price_weekend && villa.price_weekend !== villa.price_weekday && (
          <p className="text-xs text-muted">Jumat & Sabtu: {rupiah(villa.price_weekend)} / malam</p>
        )}
        {mode === "hourly" && <p className="text-xs text-muted">Minimal {minHours} jam · buka {open}–{close}</p>}
      </div>

      {canNightly && canHourly && (
        <div className="grid grid-cols-2 rounded-full bg-surface p-1 text-sm font-semibold">
          {(["nightly", "hourly"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                if (m === mode) return;
                setMode(m);
                setHint(false);
                setError(null);
                setStart(null);
                setEnd(null);
                setHourStart("");
                setHourEnd("");
              }}
              className={cn("rounded-full py-2", mode === m && "bg-white shadow-sm")}
              aria-pressed={mode === m}
            >
              {m === "nightly" ? "Per malam" : "Per jam"}
            </button>
          ))}
        </div>
      )}

      <div>
        <p className="mb-2 text-sm font-bold">
          {mode === "nightly"
            ? start && !end
              ? "Pilih tanggal check-out"
              : "Pilih tanggal check-in"
            : "Pilih tanggal"}
        </p>
        <AvailabilityCalendar
          bookedNights={bookedNights}
          mode={mode === "nightly" ? "range" : "single"}
          start={start}
          end={end}
          onChange={onDates}
        />
        {start && (
          <div className="mt-2 flex items-center justify-between gap-3 text-sm">
            <p>
              {mode === "nightly"
                ? `${formatDateID(start)}${end ? ` sampai ${formatDateID(end)} · ${daysBetween(start, end)} malam` : ""}`
                : formatDateID(start)}
            </p>
            <button type="button" onClick={() => onDates(null, null)} className="shrink-0 font-semibold text-brand-700 underline">
              Hapus tanggal
            </button>
          </div>
        )}
        {rangeHasBooked && (
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-accent-50 p-3 text-sm text-accent-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> Ada tanggal yang sudah terisi, coba tanggal lain.
          </p>
        )}
      </div>

      {overMax && <p className="text-sm text-red-600">Maksimal 30 malam sekali pesan. Untuk lebih lama, tanyakan langsung ke owner.</p>}

      {mode === "hourly" && start && (
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold">
            Jam mulai
            <select value={hourStart} onChange={(e) => { setHourStart(e.target.value); setHourEnd(""); }} className={cn(inputCls, "mt-1")}>
              <option value="">Pilih</option>
              {hourList(open, close).slice(0, -1).map((h) => (
                <option key={h} value={h} disabled={isPast(h) || overlaps(h, `${String(Number(h.slice(0, 2)) + 1).padStart(2, "0")}:00`)}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold">
            Jam selesai
            <select value={hourEnd} onChange={(e) => setHourEnd(e.target.value)} className={cn(inputCls, "mt-1")} disabled={!hourStart}>
              <option value="">Pilih</option>
              {hourList(open, close)
                .filter((h) => hourStart && Number(h.slice(0, 2)) - Number(hourStart.slice(0, 2)) >= minHours)
                .map((h) => (
                  <option key={h} value={h} disabled={overlaps(hourStart, h)}>
                    {h}
                  </option>
                ))}
            </select>
          </label>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-semibold">
          Jumlah tamu
          <input
            type="number"
            min={1}
            max={villa.capacity}
            inputMode="numeric"
            required
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className={cn(inputCls, "mt-1")}
            placeholder={`Maks. ${villa.capacity}`}
          />
        </label>
        {mode === "nightly" && (
          <label className="text-sm font-semibold">
            Perkiraan datang
            <input type="time" value={arrival} onChange={(e) => setArrival(e.target.value)} className={cn(inputCls, "mt-1")} />
          </label>
        )}
      </div>
      {g > villa.capacity && <p className="text-sm text-red-600">Maksimal {villa.capacity} orang untuk villa ini.</p>}

      <label className="block text-sm font-semibold">
        Nama pemesan
        <input
          type="text"
          required
          maxLength={60}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={cn(inputCls, "mt-1")}
          placeholder="Nama kamu"
        />
      </label>
      <label className="block text-sm font-semibold">
        Catatan <span className="font-normal text-muted">(opsional)</span>
        <textarea
          maxLength={300}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={cn(inputCls, "mt-1")}
          placeholder="Misal: butuh extra bed, bawa anak kecil"
        />
      </label>

      {estimate && (
        <div className="space-y-1 border-t border-line pt-4 text-sm">
          {estimate.nights.length > 0 &&
            Object.entries(
              estimate.nights.reduce<Record<string, { n: number; rate: number }>>((acc, n) => {
                const k = `${n.rate}|${n.label ?? ""}`;
                acc[k] = { n: (acc[k]?.n ?? 0) + 1, rate: n.rate };
                return acc;
              }, {}),
            ).map(([k, v]) => (
              <p key={k} className="flex justify-between text-muted">
                <span>
                  {rupiah(v.rate)} × {v.n} malam {k.split("|")[1] ? `(${k.split("|")[1]})` : ""}
                </span>
                <span>{rupiah(v.rate * v.n)}</span>
              </p>
            ))}
          <p className="flex justify-between text-base font-bold">
            <span>Perkiraan total</span>
            <span>{rupiah(estimate.total)}</span>
          </p>
          <p className="text-xs text-muted">Harga final dikonfirmasi owner lewat WhatsApp.</p>
        </div>
      )}

      {error && (
        <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      {hint && missingForm && (
        <p className="flex items-start gap-2 rounded-xl bg-accent-50 p-3 text-sm text-accent-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {missingForm}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-full bg-accent-400 px-6 py-3.5 font-bold text-ink transition hover:bg-accent-500 disabled:cursor-not-allowed disabled:opacity-50",
          missingForm && "opacity-70",
        )}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <MessageCircle className="h-5 w-5" />}
        Kirim via WhatsApp
      </button>
      <p className="text-center text-xs text-muted">
        Belum ada pembayaran di sini. Nama & catatanmu hanya masuk ke pesan WhatsApp.
      </p>
    </form>
  );
}
