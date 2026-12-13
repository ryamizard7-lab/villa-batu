"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, cn, formatDateID, todayWIB } from "@/lib/format";

const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

type Props = {
  /** Tanggal yang malamnya sudah terisi (YYYY-MM-DD) */
  bookedNights: Set<string>;
  mode: "range" | "single";
  start: string | null;
  end: string | null;
  onChange: (start: string | null, end: string | null) => void;
  monthsAhead?: number;
};

function monthKey(iso: string) {
  return iso.slice(0, 7);
}

function monthDays(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const pad = first.getUTCDay();
  const days: (string | null)[] = Array(pad).fill(null);
  for (let d = 1; d <= count; d++) days.push(`${ym}-${String(d).padStart(2, "0")}`);
  return days;
}

function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** Kalender ketersediaan 6 bulan (FR-02). Tanggal terisi abu-abu & tidak bisa dipilih. */
export function AvailabilityCalendar({ bookedNights, mode, start, end, onChange, monthsAhead = 6 }: Props) {
  const today = todayWIB();
  const firstMonth = monthKey(today);
  const lastMonth = shiftMonth(firstMonth, monthsAhead - 1);
  const [view, setView] = useState(start ? monthKey(start) : firstMonth);
  const maxDate = addDays(today, 31 * monthsAhead);

  const months = useMemo(() => [view], [view]);

  function pick(d: string) {
    if (mode === "single") {
      onChange(d === start ? null : d, null);
      return;
    }
    if (d === start && !end) {
      onChange(null, null); // ketuk lagi = batal
    } else if (!start || end || d < start) {
      onChange(d, null);
    } else {
      onChange(start, d);
    }
  }

  function state(d: string) {
    const past = d < today || d > maxDate;
    const booked = bookedNights.has(d);
    // Hari check-out boleh jatuh di tanggal terisi (malamnya tidak dipakai).
    const asCheckout = mode === "range" && start && !end && d > start;
    const disabled = past || (booked && !asCheckout);
    const selected = d === start || d === end;
    const inRange = start && end && d > start && d < end;
    return { past, booked, disabled, selected, inRange };
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView(shiftMonth(view, -1))}
          disabled={view <= firstMonth}
          className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface disabled:opacity-30"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setView(shiftMonth(view, 1))}
          disabled={view >= lastMonth}
          className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface disabled:opacity-30"
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <div>
        {months.map((ym) => (
          <div key={ym}>
            <p className="mb-2 text-center font-bold">
              {new Date(ym + "-01T00:00:00Z").toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })}
            </p>
            <div className="grid grid-cols-7 text-center text-xs text-muted">
              {DOW.map((d) => (
                <span key={d} className="py-1">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {monthDays(ym).map((d, i) => {
                if (!d) return <span key={`p${i}`} />;
                const s = state(d);
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={s.disabled}
                    onClick={() => pick(d)}
                    className={cn(
                      "mx-auto grid h-10 w-10 place-items-center rounded-full text-sm",
                      s.selected && "bg-brand-600 font-bold text-white",
                      s.inRange && "bg-brand-100 text-brand-900",
                      !s.selected && !s.inRange && !s.disabled && "hover:border hover:border-ink",
                      s.booked && !s.selected && "text-muted/50 line-through",
                      s.past && "text-muted/40",
                    )}
                    aria-label={`${formatDateID(d, { day: "numeric", month: "long", year: "numeric" })}${s.booked ? " (terisi)" : ""}`}
                    aria-pressed={s.selected}
                  >
                    {Number(d.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-brand-600" /> Dipilih
        </span>
        <span className="line-through">12</span> Sudah terisi
      </p>
    </div>
  );
}
