/** Samakan nomor WA Indonesia ke bentuk 62xxxxxxxx. null bila tidak valid. */
export function normalizeWa(v: string | null | undefined): string | null {
  let d = (v ?? "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return /^62\d{8,13}$/.test(d) ? d : null;
}

/** Kota Batu dan sekitarnya; titik di luar ini hampir pasti salah ketik. */
export const inBatu = (lat: number, lng: number) => lat > -8.1 && lat < -7.6 && lng > 112.3 && lng < 112.8;
