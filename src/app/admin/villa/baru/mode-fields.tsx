"use client";

import { useState } from "react";
import { RentalModeSwitches } from "@/components/rental-mode-switches";
import type { RentalMode } from "@/lib/types";

export function ModeFields() {
  const [mode, setMode] = useState<RentalMode>("nightly");
  const field = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base font-normal outline-none focus:border-brand-600";
  return (
    <>
      <input type="hidden" name="rental_mode" value={mode} />
      <RentalModeSwitches
        mode={mode}
        onChange={setMode}
        nightly={<label className="block text-sm font-semibold">Harga weekday / malam (Rp)<input name="price_weekday" type="number" min={1} required className={field} /></label>}
        hourly={<label className="block text-sm font-semibold">Harga / jam (Rp)<input name="price_hourly" type="number" min={1} required className={field} /></label>}
      />
    </>
  );
}
