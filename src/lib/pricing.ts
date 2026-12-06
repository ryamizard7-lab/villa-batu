import type { SpecialPrice } from "./types";
import { addDays } from "./format";

/** Jumat & Sabtu malam dihitung harga weekend. */
export function isWeekendNight(iso: string) {
  const day = new Date(iso + "T00:00:00Z").getUTCDay();
  return day === 5 || day === 6;
}

export function nightlyRate(
  iso: string,
  base: { weekday: number | null; weekend: number | null },
  specials: SpecialPrice[],
) {
  const sp = specials.find((s) => s.price_nightly != null && iso >= s.start_date && iso <= s.end_date);
  if (sp) return { rate: sp.price_nightly!, label: sp.label };
  const weekend = isWeekendNight(iso);
  return { rate: (weekend ? base.weekend ?? base.weekday : base.weekday) ?? 0, label: weekend ? "Weekend" : null };
}

export function estimateNightly(
  checkIn: string,
  checkOut: string,
  base: { weekday: number | null; weekend: number | null },
  specials: SpecialPrice[],
) {
  const nights: { date: string; rate: number; label: string | null }[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    nights.push({ date: d, ...nightlyRate(d, base, specials) });
  }
  return { nights, total: nights.reduce((s, n) => s + n.rate, 0) };
}

export function estimateHourly(date: string, hours: number, baseHourly: number | null, specials: SpecialPrice[]) {
  const sp = specials.find((s) => s.price_hourly != null && date >= s.start_date && date <= s.end_date);
  const rate = sp?.price_hourly ?? baseHourly ?? 0;
  return { rate, total: rate * hours, label: sp?.label ?? null };
}
