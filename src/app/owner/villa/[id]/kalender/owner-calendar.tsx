"use client";

import { siteConfig } from "@/config/site";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addDays, cn, formatDateID, todayWIB } from "@/lib/format";

type Slot = { id: string; date: string; start_time: string | null; end_time: string | null; source: string; note: string | null };
type Villa = { id: string; rental_mode: string; open_time: string | null; close_time: string | null };

const DOW = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const SOURCES = [
  ["other", "Lainnya (OTA, langsung, dll)"],
  ["villabatu", `Dari ${siteConfig.name}`],
];

function monthGrid(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const pad = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array(pad).fill(null), ...Array.from({ length: count }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`)] as (string | null)[];
}
function shift(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export function OwnerCalendar({ villa, slots }: { villa: Villa; slots: Slot[] }) {
  const router = useRouter();
  const today = todayWIB();
  const [view, setView] = useState(today.slice(0, 7));
  const [rangeStart, setRangeStart] = useState<string | null>(null);
  const [rangeMode, setRangeMode] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [source, setSource] = useState("other");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const hourly = villa.rental_mode !== "nightly";

  const full = useMemo(() => new Map(slots.filter((s) => !s.start_time).map((s) => [s.date, s])), [slots]);
  const partial = useMemo(() => {
    const m = new Map<string, Slot[]>();
    slots.filter((s) => s.start_time).forEach((s) => m.set(s.date, [...(m.get(s.date) ?? []), s]));
    return m;
  }, [slots]);

  function run(fn: () => Promise<{ error: { message: string } | null }>) {
    setErr(null);
    start(async () => {
      const { error } = await fn();
      if (error) setErr("Gagal menyimpan. Coba lagi.");
      // Mengubah kalender = kalender terbaru.
      else await sb.from("villas").update({ calendar_confirmed_at: new Date().toISOString() }).eq("id", villa.id);
      router.refresh();
    });
  }
  const sb = createClient();

  const ICAL = "Tanggal ini terisi dari kalender Airbnb/Booking.com. Batalkan di sana, nanti di sini ikut kosong.";

  function toggleDay(d: string) {
    const existing = full.get(d);
    // Dihapus di sini pun akan muncul lagi saat sinkron berikutnya.
    if (existing?.source === "ical") return setErr(ICAL);
    if (existing) run(async () => sb.from("availability").delete().eq("id", existing.id));
    else run(async () => sb.from("availability").insert({ villa_id: villa.id, date: d, source }));
  }

  function markRange(a: string, b: string, booked: boolean) {
    const [from, to] = a <= b ? [a, b] : [b, a];
    const days: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
    if (booked) {
      const rows = days.filter((d) => !full.has(d)).map((d) => ({ villa_id: villa.id, date: d, source }));
      run(async () => (rows.length ? sb.from("availability").insert(rows) : { error: null }));
    } else {
      const rows = days.map((d) => full.get(d)).filter((s) => s !== undefined);
      const ids = rows.filter((s) => s.source !== "ical").map((s) => s.id);
      if (rows.length && !ids.length) {
        setRangeStart(null);
        return setErr(ICAL);
      }
      run(async () => (ids.length ? sb.from("availability").delete().in("id", ids) : { error: null }));
    }
    setRangeStart(null);
  }

  const [slotStart, setSlotStart] = useState("");
  const [slotEnd, setSlotEnd] = useState("");

  return (
    <section className="rounded-card border border-line bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setView(shift(view, -1))} disabled={view <= today.slice(0, 7)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface disabled:opacity-30" aria-label="Bulan sebelumnya">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <p className="min-w-40 text-center font-bold">
            {new Date(view + "-01T00:00:00Z").toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })}
          </p>
          <button type="button" onClick={() => setView(shift(view, 1))} disabled={view >= shift(today.slice(0, 7), 11)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface disabled:opacity-30" aria-label="Bulan berikutnya">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <label className="text-sm">
          Sumber booking:{" "}
          <select value={source} onChange={(e) => setSource(e.target.value)} className="ml-1 rounded-lg border border-line px-2 py-1.5">
            {SOURCES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-7 text-center text-xs text-muted">
        {DOW.map((d) => <span key={d} className="py-1">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {monthGrid(view).map((d, i) => {
          if (!d) return <span key={i} />;
          const past = d < today;
          const isFull = full.has(d);
          const hasSlots = partial.has(d);
          const inRange = rangeStart && d === rangeStart;
          return (
            <button
              key={d}
              type="button"
              disabled={past || pending}
              onClick={() => {
                setErr(null);
                if (hourly && !rangeMode) {
                  setSelected(selected === d ? null : d);
                  return;
                }
                if (!rangeMode) toggleDay(d);
                else if (!rangeStart) setRangeStart(d);
                else markRange(rangeStart, d, !full.has(rangeStart));
              }}
              className={cn(
                "flex h-14 flex-col items-center justify-center rounded-xl border text-sm",
                past && "border-transparent text-muted/40",
                !past && !isFull && "border-line hover:border-ink",
                isFull && "border-ink bg-ink font-semibold text-white",
                hasSlots && !isFull && "border-accent-400 bg-accent-50",
                inRange && "ring-2 ring-brand-600",
                selected === d && "ring-2 ring-brand-600",
              )}
              aria-pressed={isFull}
              aria-label={`${formatDateID(d)}${isFull ? ", terisi" : hasSlots ? ", sebagian jam terisi" : ", kosong"}`}
            >
              {Number(d.slice(8))}
              {isFull && <span className="text-[10px] font-normal">{full.get(d)!.source === "ical" ? "iCal" : "Terisi"}</span>}
              {hasSlots && !isFull && <span className="text-[10px] text-accent-700">{partial.get(d)!.length} slot</span>}
            </button>
          );
        })}
      </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <div className="flex rounded-full border border-line p-1 font-semibold">
            {([false, true] as const).map((m) => (
              <button key={String(m)} type="button" onClick={() => { setRangeMode(m); setRangeStart(null); setSelected(null); }} className={cn("rounded-full px-3 py-1.5", rangeMode === m && "bg-brand-600 text-white")}>
                {m ? "Rentang" : "Satu tanggal"}
              </button>
            ))}
          </div>
          <p className="text-muted">
            {!rangeMode
              ? hourly ? "Ketuk tanggal untuk mengatur jam atau menandai seharian." : "Ketuk tanggal untuk menandai atau membatalkan terisi."
              : rangeStart
                ? `Awal: ${formatDateID(rangeStart)}. Ketuk tanggal akhir untuk ${full.has(rangeStart) ? "membatalkan" : "menandai"} rentang.`
                : "Ketuk tanggal awal rentang."}
          </p>
        </div>

      {hourly && selected && (
        <div className="mt-5 space-y-3 rounded-xl bg-surface p-4">
          <p className="font-bold">{formatDateID(selected)}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => toggleDay(selected)}
              className="rounded-full border border-ink px-4 py-2 text-sm font-semibold"
            >
              {full.has(selected) ? "Batalkan terisi seharian" : "Tandai terisi seharian"}
            </button>
          </div>
          <ul className="space-y-1 text-sm">
            {(partial.get(selected) ?? []).map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-lg bg-white px-3 py-2">
                <span>{s.start_time?.slice(0, 5)}–{s.end_time?.slice(0, 5)} terisi</span>
                <button type="button" onClick={() => run(async () => sb.from("availability").delete().eq("id", s.id))} aria-label="Hapus slot" className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <label>Mulai<input type="time" step={3600} value={slotStart} onChange={(e) => setSlotStart(e.target.value)} className="ml-1 rounded-lg border border-line px-2 py-1.5" /></label>
            <label>Selesai<input type="time" step={3600} value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} className="ml-1 rounded-lg border border-line px-2 py-1.5" /></label>
            <button
              type="button"
              disabled={!slotStart || !slotEnd || slotEnd <= slotStart || pending}
              onClick={() => {
                if (full.has(selected)) return setErr("Tanggal ini sudah terisi seharian.");
                if ((partial.get(selected) ?? []).some((s) => s.start_time!.slice(0, 5) < slotEnd && s.end_time!.slice(0, 5) > slotStart))
                  return setErr("Jam itu bertabrakan dengan slot yang sudah terisi.");
                run(async () => sb.from("availability").insert({ villa_id: villa.id, date: selected, start_time: slotStart, end_time: slotEnd, source }));
                setSlotStart("");
                setSlotEnd("");
              }}
              className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              Tandai slot terisi
            </button>
          </div>
        </div>
      )}

      {pending && <p className="mt-3 flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan…</p>}
      {err && <p className="mt-3 text-sm text-red-600" role="alert">{err}</p>}
    </section>
  );
}
