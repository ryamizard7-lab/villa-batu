"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { siteConfig } from "@/config/site";
import { addDays, todayWIB } from "@/lib/format";

type Props = {
  initial?: { area?: string; checkIn?: string; checkOut?: string; guests?: number };
  compact?: boolean;
};

/** Search bar berbentuk pil ala Airbnb. Di HP tampil bertumpuk. */
export function SearchBar({ initial = {}, compact = false }: Props) {
  const router = useRouter();
  const today = todayWIB();
  const [area, setArea] = useState(initial.area ?? "");
  const [checkIn, setCheckIn] = useState(initial.checkIn ?? "");
  const [checkOut, setCheckOut] = useState(initial.checkOut ?? "");
  const [guests, setGuests] = useState(initial.guests ? String(initial.guests) : "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    if (area) p.set("area", area);
    if (checkIn) p.set("checkin", checkIn);
    if (checkIn && checkOut && checkOut > checkIn) p.set("checkout", checkOut);
    if (guests) p.set("tamu", guests);
    router.push(`/villa${p.size ? `?${p}` : ""}`);
  }

  const field = "flex flex-col px-5 py-2.5 text-left rounded-full hover:bg-surface focus-within:bg-surface";
  const label = "text-xs font-bold text-ink";
  const input = "bg-transparent text-sm text-muted outline-none placeholder:text-muted w-full";

  return (
    <form
      onSubmit={submit}
      className={`grid w-full grid-cols-1 gap-1 rounded-3xl border border-line bg-white p-2 shadow-float md:grid-cols-[1.2fr_1fr_1fr_0.8fr_auto] md:items-center md:rounded-full ${compact ? "max-w-4xl" : "max-w-5xl"}`}
    >
      <label className={field}>
        <span className={label}>Lokasi</span>
        <select value={area} onChange={(e) => setArea(e.target.value)} className={input} aria-label="Pilih kecamatan">
          <option value="">Semua area Kota Batu</option>
          {siteConfig.areas.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      <label className={field}>
        <span className={label}>Check-in</span>
        <input
          type="date"
          min={today}
          value={checkIn}
          onChange={(e) => {
            setCheckIn(e.target.value);
            if (!checkOut || checkOut <= e.target.value) setCheckOut(addDays(e.target.value, 1));
          }}
          className={input}
        />
      </label>
      <label className={field}>
        <span className={label}>Check-out</span>
        <input
          type="date"
          min={checkIn ? addDays(checkIn, 1) : addDays(today, 1)}
          value={checkOut}
          onChange={(e) => setCheckOut(e.target.value)}
          className={input}
        />
      </label>
      <label className={field}>
        <span className={label}>Tamu</span>
        <input
          type="number"
          min={1}
          max={200}
          inputMode="numeric"
          placeholder="Jumlah orang"
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
          className={input}
        />
      </label>
      <button
        type="submit"
        className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand-600 px-6 font-semibold text-white transition hover:bg-brand-700 md:h-12 md:w-12 md:px-0 lg:w-auto lg:px-6"
      >
        <Search className="h-5 w-5" aria-hidden />
        <span className="md:hidden lg:inline">Cari</span>
      </button>
    </form>
  );
}
