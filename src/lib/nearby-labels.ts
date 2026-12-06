export const NEARBY_CATEGORIES = [
  { value: "harian", label: "Kebutuhan harian", hint: "Minimarket, supermarket, ATM" },
  { value: "makan", label: "Tempat makan", hint: "Warung, rumah makan, kafe" },
  { value: "ibadah", label: "Tempat ibadah", hint: "Masjid, musala, gereja" },
  { value: "kesehatan", label: "Kesehatan", hint: "Apotek, klinik, rumah sakit" },
  { value: "transportasi", label: "Transportasi", hint: "SPBU, terminal, stasiun" },
  { value: "wisata", label: "Tempat wisata", hint: "Objek wisata terdekat" },
] as const;

export function formatDistance(m: number) {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`;
}
