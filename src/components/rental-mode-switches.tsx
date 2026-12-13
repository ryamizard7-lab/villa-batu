"use client";

import { cn } from "@/lib/format";
import type { RentalMode } from "@/lib/types";

function SwitchRow({ label, on, onToggle, offHint, children }: { label: string; on: boolean; onToggle: () => void; offHint: string; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-2xl border p-4 transition-colors", on ? "border-brand-600/40 bg-brand-50/40" : "border-line")}>
      <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="flex w-full items-center justify-between gap-4 text-left">
        <span>
          <span className="block text-sm font-bold">{label}</span>
          <span className="block text-xs text-muted">{on ? "Aktif" : offHint}</span>
        </span>
        <span aria-hidden className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-brand-600" : "bg-neutral-300")}>
          <span className={cn("absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform", on && "translate-x-5")} />
        </span>
      </button>
      {/* Saat nonaktif isian tidak ikut terkirim, tapi angkanya tidak hilang kalau diaktifkan lagi. */}
      <fieldset disabled={!on} className={cn("mt-4", !on && "hidden")}>
        <legend className="sr-only">{label}</legend>
        {children}
      </fieldset>
    </div>
  );
}

/** Dua sakelar cara sewa. Minimal satu selalu aktif: mematikan yang terakhir menyalakan yang lain. */
export function RentalModeSwitches({ mode, onChange, nightly, hourly }: { mode: RentalMode; onChange: (mode: RentalMode) => void; nightly: React.ReactNode; hourly: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <SwitchRow label="Terima sewa per malam" on={mode !== "hourly"} onToggle={() => onChange(mode === "hourly" ? "both" : "hourly")} offHint="Nonaktif. Tamu tidak bisa memesan per malam.">
        {nightly}
      </SwitchRow>
      <SwitchRow label="Terima sewa per jam" on={mode !== "nightly"} onToggle={() => onChange(mode === "nightly" ? "both" : "nightly")} offHint="Nonaktif. Tamu tidak bisa memesan per jam.">
        {hourly}
      </SwitchRow>
      <p className="text-xs text-muted">Minimal satu cara sewa harus aktif.</p>
    </div>
  );
}
