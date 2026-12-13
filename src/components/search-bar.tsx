"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Search, X } from "lucide-react";
import { addDays, formatDateID, isDate, todayWIB } from "@/lib/format";

type Props = {
  initial?: { q?: string; checkIn?: string; checkOut?: string; guests?: number };
  compact?: boolean;
};

const SUGGESTIONS = ["Kolam renang", "Dekat Jatim Park", "Rombongan 30 orang", "Bumiaji", "View gunung"];

/** Pencarian kata/kalimat + tanggal + tamu. Filter lain (area, harga, dll.) tetap terbawa. */
export function SearchBar({ initial = {}, compact = false }: Props) {
  const router = useRouter();
  const sp = useSearchParams();
  const today = todayWIB();
  const [q, setQ] = useState(initial.q ?? "");
  const [checkIn, setCheckIn] = useState(initial.checkIn ?? "");
  const [checkOut, setCheckOut] = useState(initial.checkOut ?? "");
  const [guests, setGuests] = useState(initial.guests ? String(initial.guests) : "");
  const [more, setMore] = useState(false);

  function go(text = q) {
    const p = new URLSearchParams(compact ? sp.toString() : "");
    for (const k of ["q", "checkin", "checkout", "tamu"]) p.delete(k);
    if (text.trim()) p.set("q", text.trim());
    if (isDate(checkIn) && checkIn >= today) p.set("checkin", checkIn);
    if (isDate(checkIn) && checkIn >= today && checkOut && checkOut > checkIn) p.set("checkout", checkOut);
    if (Number(guests) > 0) p.set("tamu", guests);
    router.push(`/villa${p.size ? `?${p}` : ""}`);
  }

  const label = "text-xs font-bold text-ink";
  const input = "w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted";
  const dateText = isDate(checkIn)
    ? `${formatDateID(checkIn, { day: "numeric", month: "short" })}${checkOut ? ` – ${formatDateID(checkOut, { day: "numeric", month: "short" })}` : ""}`
    : "Tanggal";

  return (
    <div className={compact ? "max-w-4xl" : "max-w-5xl"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className="w-full rounded-[28px] border border-line bg-white p-1.5 shadow-float md:grid md:grid-cols-[1.6fr_1fr_1fr_0.8fr_auto] md:items-center md:rounded-full md:p-2"
      >
        {/* Kata kunci */}
        <label className="flex items-center gap-3 rounded-full px-4 py-2 hover:bg-surface focus-within:bg-surface md:flex-col md:items-start md:gap-0 md:px-5 md:py-2.5">
          <Search className="h-5 w-5 shrink-0 text-ink md:hidden" aria-hidden />
          <span className={`${label} hidden md:block`}>Cari</span>
          <span className="flex w-full items-center gap-2">
            <input
              type="search"
              enterKeyHint="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nama villa, daerah, fasilitas…"
              className={`${input} py-1 text-[15px] md:py-0 md:text-sm`}
              aria-label="Cari villa dengan kata atau kalimat"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Hapus teks" className="text-muted">
                <X className="h-4 w-4" />
              </button>
            )}
          </span>
          <button type="submit" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white md:hidden" aria-label="Cari">
            <Search className="h-5 w-5" />
          </button>
        </label>

        {/* HP: tanggal & tamu dilipat */}
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-left text-sm text-muted md:hidden">
          <CalendarDays className="h-4 w-4" /> {dateText} · {guests ? `${guests} tamu` : "Tamu"}
          <span className="ml-auto text-xs font-semibold text-brand-700">{more ? "Tutup" : "Ubah"}</span>
        </button>

        <div className={`${more ? "grid" : "hidden"} grid-cols-2 gap-1 px-2 pb-2 md:contents`}>
          <label className="flex flex-col rounded-2xl px-3 py-2 hover:bg-surface focus-within:bg-surface md:rounded-full md:px-5 md:py-2.5">
            <span className={label}>Check-in</span>
            <input
              type="date"
              min={today}
              value={checkIn}
              onChange={(e) => {
                const v = e.target.value;
                setCheckIn(v);
                if (!v) setCheckOut("");
                else if (isDate(v) && (!checkOut || checkOut <= v)) setCheckOut(addDays(v, 1));
              }}
              className={input}
            />
          </label>
          <label className="flex flex-col rounded-2xl px-3 py-2 hover:bg-surface focus-within:bg-surface md:rounded-full md:px-5 md:py-2.5">
            <span className={label}>Check-out</span>
            <input type="date" min={addDays(isDate(checkIn) ? checkIn : today, 1)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className={input} />
          </label>
          <label className="col-span-2 flex flex-col rounded-2xl px-3 py-2 hover:bg-surface focus-within:bg-surface md:col-span-1 md:rounded-full md:px-5 md:py-2.5">
            <span className={label}>Tamu</span>
            <input type="number" min={1} max={200} inputMode="numeric" placeholder="Jumlah orang" value={guests} onChange={(e) => setGuests(e.target.value)} className={input} />
          </label>
          {(checkIn || checkOut || guests) && (
            <button
              type="button"
              onClick={() => {
                setCheckIn("");
                setCheckOut("");
                setGuests("");
              }}
              className="col-span-2 text-sm font-semibold text-muted underline md:hidden"
            >
              Kosongkan tanggal & tamu
            </button>
          )}
          <button type="submit" className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-full bg-brand-600 px-6 font-semibold text-white transition hover:bg-brand-700 md:hidden">
            <Search className="h-5 w-5" aria-hidden /> Cari
          </button>
        </div>

        <button
          type="submit"
          className="hidden h-12 items-center justify-center gap-2 rounded-full bg-brand-600 px-6 font-semibold text-white transition hover:bg-brand-700 md:flex md:w-12 md:px-0 lg:w-auto lg:px-6"
          aria-label="Cari"
        >
          <Search className="h-5 w-5" aria-hidden />
          <span className="hidden lg:inline">Cari</span>
        </button>
      </form>

      {!compact && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setQ(s);
                go(s);
              }}
              className="shrink-0 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-ink/80 hover:border-ink"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
