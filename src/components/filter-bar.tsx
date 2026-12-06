"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import type { Facility } from "@/lib/types";

const sorts = [
  ["rekomendasi", "Rekomendasi"],
  ["termurah", "Termurah"],
  ["kapasitas", "Kapasitas terbesar"],
  ["rating", "Rating tertinggi"],
] as const;

export function FilterBar({ facilities }: { facilities: Facility[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState(sp.get("min") ?? "");
  const [max, setMax] = useState(sp.get("max") ?? "");
  const [fac, setFac] = useState<string[]>(sp.get("fasilitas")?.split(",").filter(Boolean) ?? []);

  function apply(patch: Record<string, string | null>) {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    router.push(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  }

  const activeCount = [sp.get("min"), sp.get("max"), sp.get("fasilitas")].filter(Boolean).length;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-ink"
        aria-expanded={open}
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filter
        {activeCount > 0 && (
          <span className="rounded-full bg-brand-600 px-2 text-xs text-white">{activeCount}</span>
        )}
      </button>
      <select
        value={sp.get("urut") ?? "rekomendasi"}
        onChange={(e) => apply({ urut: e.target.value === "rekomendasi" ? null : e.target.value })}
        className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold"
        aria-label="Urutkan"
      >
        {sorts.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>

      {open && (
        <div className="mt-2 w-full rounded-card border border-line bg-white p-5 shadow-card">
          <div className="grid gap-6 md:grid-cols-[1fr_2fr]">
            <div>
              <h3 className="mb-2 text-sm font-bold">Kisaran harga (per malam/jam)</h3>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Min"
                  value={min}
                  onChange={(e) => setMin(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2.5 text-sm"
                  aria-label="Harga minimum"
                />
                <span className="text-muted">–</span>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Maks"
                  value={max}
                  onChange={(e) => setMax(e.target.value)}
                  className="w-full rounded-xl border border-line px-3 py-2.5 text-sm"
                  aria-label="Harga maksimum"
                />
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-bold">Fasilitas</h3>
              <div className="flex flex-wrap gap-2">
                {facilities.map((f) => {
                  const on = fac.includes(f.slug);
                  return (
                    <button
                      key={f.slug}
                      type="button"
                      onClick={() => setFac(on ? fac.filter((x) => x !== f.slug) : [...fac, f.slug])}
                      className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-brand-600 bg-brand-50 font-semibold text-brand-800" : "border-line"}`}
                      aria-pressed={on}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setMin("");
                setMax("");
                setFac([]);
                apply({ min: null, max: null, fasilitas: null });
                setOpen(false);
              }}
              className="rounded-full px-4 py-2 text-sm font-semibold underline"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => {
                apply({ min: min || null, max: max || null, fasilitas: fac.join(",") || null });
                setOpen(false);
              }}
              className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Terapkan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ClearFilters() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push("/villa")}
      className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 font-semibold text-white"
    >
      <X className="h-4 w-4" aria-hidden /> Hapus filter
    </button>
  );
}
