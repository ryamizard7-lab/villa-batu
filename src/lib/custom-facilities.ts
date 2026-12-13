/** Aturan fasilitas tambahan buatan owner; sama dengan check di tabel villa_custom_facilities. */
export const MAX_CUSTOM_FACILITIES = 20;

export function cleanFacility(raw: string): { name: string } | { error: string } {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 2) return { error: "Nama fasilitas minimal 2 huruf." };
  if (name.length > 40) return { error: "Nama fasilitas maksimal 40 huruf." };
  if (name.replace(/\D/g, "").length >= 8 || /https?:|www\.|wa\.me|\.com|@/i.test(name))
    return { error: "Nomor telepon atau tautan tidak boleh ditulis di fasilitas." };
  return { name };
}

/** Bersihkan & buang yang kembar (tanpa membedakan huruf besar/kecil). */
export function cleanFacilities(raw: string[]): { names: string[] } | { error: string } {
  const names = new Map<string, string>();
  for (const r of raw) {
    const c = cleanFacility(r);
    if ("error" in c) return c;
    if (!names.has(c.name.toLowerCase())) names.set(c.name.toLowerCase(), c.name);
  }
  if (names.size > MAX_CUSTOM_FACILITIES) return { error: `Maksimal ${MAX_CUSTOM_FACILITIES} fasilitas tambahan.` };
  return { names: [...names.values()] };
}
