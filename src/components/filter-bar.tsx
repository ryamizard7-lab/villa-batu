"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/format";
import { PriceInput } from "./price-input";
import { CITY_CENTER_DESC } from "@/lib/city-center";
import type { Facility } from "@/lib/types";

const SORTS = [
  ["rekomendasi", "Rekomendasi"],
  ["termurah", "Termurah"],
  ["kapasitas", "Kapasitas terbesar"],
  ["rating", "Rating tertinggi"],
  ["pusat", "Terdekat ke pusat kota"],
] as const;

const PRICES = [
  ["", "1000000", "< Rp1 jt"],
  ["1000000", "2000000", "Rp1–2 jt"],
  ["2000000", "3500000", "Rp2–3,5 jt"],
  ["3500000", "", "> Rp3,5 jt"],
] as const;

const SECTIONS = [
  ["f-urut", "Urutkan"],
  ["f-area", "Area"],
  ["f-harga", "Harga"],
  ["f-tamu", "Tamu & kamar"],
  ["f-mode", "Cara sewa"],
  ["f-fasilitas", "Fasilitas"],
] as const;

const KEYS = ["urut", "area", "pusat", "min", "max", "tamu", "kamar", "mode", "fasilitas"] as const;
type State = Record<(typeof KEYS)[number], string>;

function fromParams(sp: URLSearchParams): State {
  return Object.fromEntries(KEYS.map((k) => [k, sp.get(k) ?? ""])) as State;
}

/** Bar filter yang menempel di bawah header + panel filter lengkap yang muncul dari bawah (ala Shopee). */
export function FilterBar({ facilities }: { facilities: Facility[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<State>(() => fromParams(sp));
  const [section, setSection] = useState<string>(SECTIONS[0][0]);
  const body = useRef<HTMLDivElement>(null);

  const current = fromParams(sp);
  const activeCount = (["area", "pusat", "min", "max", "tamu", "kamar", "mode", "fasilitas"] as const).filter((k) => current[k]).length;

  function push(next: Partial<State>) {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v && !(k === "urut" && v === "rekomendasi")) p.set(k, v);
      else p.delete(k);
    }
    router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  }

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const set = (k: keyof State, v: string) => setS((prev) => ({ ...prev, [k]: v }));
  const chip = (on: boolean) =>
    cn("rounded-xl border px-3.5 py-2 text-sm font-medium transition", on ? "border-brand-600 bg-brand-50 text-brand-800" : "border-transparent bg-surface text-ink hover:border-line");
  const fac = s.fasilitas.split(",").filter(Boolean);

  return (
    <>
      {/* Bar yang menempel */}
      <div className="full-bleed-bar sticky top-16 z-30 -mx-4 px-4 py-2 sm:-mx-6 sm:px-6">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
          <button
            type="button"
            onClick={() => {
              setS(fromParams(sp));
              setOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-ink px-4 py-2 text-sm font-semibold"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filter
            {activeCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-xs text-white">{activeCount}</span>}
          </button>
          <span className="h-6 w-px shrink-0 bg-line" />
          {[{ value: "", label: "Semua area" }, ...siteConfig.areas].map((a) => (
            <button
              key={a.value}
              type="button"
              onClick={() => push({ area: a.value })}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-sm font-medium",
                current.area === a.value ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line hover:border-ink",
              )}
            >
              {a.label.replace("Kec. ", "")}
            </button>
          ))}
          <button
            type="button"
            onClick={() => push({ pusat: current.pusat ? "" : "1" })}
            aria-pressed={!!current.pusat}
            title="Radius 3 km dari Alun-Alun Kota Batu"
            className={cn("shrink-0 rounded-full border px-4 py-2 text-sm font-medium", current.pusat ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line hover:border-ink")}
          >
            Pusat kota
          </button>
          <select
            value={current.urut || "rekomendasi"}
            onChange={(e) => push({ urut: e.target.value })}
            className="shrink-0 rounded-full border border-line bg-white px-3 py-2 text-sm font-medium"
            aria-label="Urutkan"
          >
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Panel filter */}
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 animate-[fade-in_.2s_ease-out] md:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter villa"
            onClick={(e) => e.stopPropagation()}
            className="flex h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white animate-[sheet-up_.25s_ease-out] md:h-[80vh] md:max-w-3xl md:rounded-3xl"
          >
            <div className="relative flex items-center justify-center border-b border-line px-4 py-4">
              <span className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line md:hidden" />
              <h2 className="text-lg font-bold">Filter</h2>
              <button type="button" onClick={() => setOpen(false)} className="absolute right-3 grid h-10 w-10 place-items-center rounded-full hover:bg-surface" aria-label="Tutup filter">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex min-h-0 flex-1">
              <nav className="w-28 shrink-0 overflow-y-auto bg-surface sm:w-40" aria-label="Bagian filter">
                {SECTIONS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSection(id);
                      body.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className={cn(
                      "block w-full border-l-4 px-3 py-4 text-left text-sm font-semibold",
                      section === id ? "border-brand-600 bg-white text-brand-800" : "border-transparent text-muted",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              <div
                ref={body}
                className="flex-1 space-y-8 overflow-y-auto px-4 py-5 sm:px-6"
                onScroll={(e) => {
                  const top = e.currentTarget.getBoundingClientRect().top;
                  for (const [id] of [...SECTIONS].reverse()) {
                    const el = e.currentTarget.querySelector(`#${id}`);
                    if (el && el.getBoundingClientRect().top - top < 80) {
                      setSection(id);
                      break;
                    }
                  }
                }}
              >
                <section id="f-urut">
                  <h3 className="mb-3 font-bold">Urutkan</h3>
                  <div className="flex flex-wrap gap-2">
                    {SORTS.map(([v, l]) => (
                      <button key={v} type="button" onClick={() => set("urut", v)} className={chip((s.urut || "rekomendasi") === v)}>{l}</button>
                    ))}
                  </div>
                </section>

                <section id="f-area">
                  <h3 className="mb-3 font-bold">Area</h3>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => set("area", "")} className={chip(!s.area)}>Semua</button>
                    {siteConfig.areas.map((a) => (
                      <button key={a.value} type="button" onClick={() => set("area", a.value)} className={chip(s.area === a.value)}>{a.label}</button>
                    ))}
                  </div>
                  <button type="button" onClick={() => set("pusat", s.pusat ? "" : "1")} aria-pressed={!!s.pusat} className={cn(chip(!!s.pusat), "mt-3")}>
                    Pusat kota saja
                  </button>
                  <p className="mt-2 text-xs text-muted">{CITY_CENTER_DESC}</p>
                </section>

                <section id="f-harga">
                  <h3 className="mb-1 font-bold">Batas harga</h3>
                  <p className="mb-3 text-xs text-muted">Per malam (atau per jam untuk sewa per jam)</p>
                  <div className="mb-3 flex items-center gap-2">
                    <PriceInput placeholder="Minimum" value={s.min} onChange={(v) => set("min", v)} className="w-full rounded-xl border border-line px-3 py-2.5 text-sm" aria-label="Harga minimum" />
                    <span className="text-muted">—</span>
                    <PriceInput placeholder="Maksimum" value={s.max} onChange={(v) => set("max", v)} className="w-full rounded-xl border border-line px-3 py-2.5 text-sm" aria-label="Harga maksimum" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PRICES.map(([lo, hi, l]) => (
                      <button key={l} type="button" onClick={() => setS((p) => ({ ...p, min: lo, max: hi }))} className={chip(s.min === lo && s.max === hi)}>{l}</button>
                    ))}
                  </div>
                </section>

                <section id="f-tamu">
                  <h3 className="mb-3 font-bold">Tamu & kamar</h3>
                  <p className="mb-2 text-sm text-muted">Jumlah tamu minimal</p>
                  <div className="flex flex-wrap gap-2">
                    {["", "10", "20", "30", "50"].map((v) => (
                      <button key={v} type="button" onClick={() => set("tamu", v)} className={chip(s.tamu === v)}>{v ? `${v}+ orang` : "Berapa saja"}</button>
                    ))}
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm">
                    Jumlah lain
                    <input type="number" min={1} max={200} inputMode="numeric" value={s.tamu} onChange={(e) => set("tamu", e.target.value)} className="w-24 rounded-xl border border-line px-3 py-2.5 text-center outline-none focus:border-brand-600" /> orang
                  </label>
                  <p className="mb-2 mt-5 text-sm text-muted">Kamar tidur minimal</p>
                  <div className="flex flex-wrap gap-2">
                    {["", "2", "3", "4", "6"].map((v) => (
                      <button key={v} type="button" onClick={() => set("kamar", v)} className={chip(s.kamar === v)}>{v ? `${v}+ kamar` : "Berapa saja"}</button>
                    ))}
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm">
                    Jumlah lain
                    <input type="number" min={1} max={50} inputMode="numeric" value={s.kamar} onChange={(e) => set("kamar", e.target.value)} className="w-24 rounded-xl border border-line px-3 py-2.5 text-center outline-none focus:border-brand-600" /> kamar
                  </label>
                </section>

                <section id="f-mode">
                  <h3 className="mb-3 font-bold">Cara sewa</h3>
                  <div className="flex flex-wrap gap-2">
                    {[["", "Semua"], ["nightly", "Per malam"], ["hourly", "Per jam"]].map(([v, l]) => (
                      <button key={v} type="button" onClick={() => set("mode", v)} className={chip(s.mode === v)}>{l}</button>
                    ))}
                  </div>
                </section>

                <section id="f-fasilitas" className="pb-10">
                  <h3 className="mb-3 font-bold">Fasilitas</h3>
                  <div className="flex flex-wrap gap-2">
                    {facilities.map((f) => {
                      const on = fac.includes(f.slug);
                      return (
                        <button key={f.slug} type="button" aria-pressed={on} onClick={() => set("fasilitas", (on ? fac.filter((x) => x !== f.slug) : [...fac, f.slug]).join(","))} className={chip(on)}>
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-line p-4">
              <button
                type="button"
                onClick={() => setS(Object.fromEntries(KEYS.map((k) => [k, ""])) as State)}
                className="rounded-full border border-brand-600 py-3 font-semibold text-brand-700"
              >
                Atur ulang
              </button>
              <button
                type="button"
                onClick={() => {
                  // Harga terbalik (min lebih besar dari maks) ditukar, bukan menghasilkan daftar kosong.
                  const flip = s.min && s.max && Number(s.min) > Number(s.max);
                  push({ ...s, ...(flip && { min: s.max, max: s.min }), tamu: Number(s.tamu) > 0 ? s.tamu : "", kamar: Number(s.kamar) > 0 ? s.kamar : "" });
                  setOpen(false);
                }}
                className="rounded-full bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function ClearFilters() {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push("/villa")} className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 font-semibold text-white">
      <X className="h-4 w-4" aria-hidden /> Hapus pencarian & filter
    </button>
  );
}
