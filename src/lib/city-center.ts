/**
 * "Pusat kota" Batu: radius 3 km dari Alun-Alun Kota Batu.
 * Mencakup Alun-alun, Jl. Panglima Sudirman & Jl. Diponegoro, Museum Angkut, Jatim Park 1 & 2, dan Batu Night Spectacular.
 */
export const CITY_CENTER = { name: "Alun-Alun Kota Batu", lat: -7.87136, lng: 112.52665, radiusKm: 3 } as const;

export const CITY_CENTER_DESC =
  "Radius 3 km dari Alun-Alun Kota Batu: dekat Museum Angkut, Jatim Park 1 & 2, BNS, kuliner, dan pusat oleh-oleh.";

/** Jarak garis lurus (km) dari Alun-alun; null bila villa belum punya titik peta. */
export function kmToCenter(v: { latitude: number | null; longitude: number | null }): number | null {
  if (v.latitude == null || v.longitude == null) return null;
  const rad = Math.PI / 180;
  const dLat = (v.latitude - CITY_CENTER.lat) * rad;
  const dLng = (v.longitude - CITY_CENTER.lng) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(CITY_CENTER.lat * rad) * Math.cos(v.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export const inCityCenter = (v: { latitude: number | null; longitude: number | null }) => {
  const km = kmToCenter(v);
  return km != null && km <= CITY_CENTER.radiusKm;
};

export function formatKm(km: number) {
  return km < 1 ? `${Math.max(100, Math.round(km * 10) * 100)} m` : `${km.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`;
}

/** Lingkaran pusat kota untuk peta (GeoJSON, urutan [lng, lat]). */
export function cityCenterCircle(points = 72) {
  const dLat = CITY_CENTER.radiusKm / 110.574;
  const dLng = CITY_CENTER.radiusKm / (111.32 * Math.cos((CITY_CENTER.lat * Math.PI) / 180));
  const ring = Array.from({ length: points + 1 }, (_, i) => {
    const t = (i / points) * 2 * Math.PI;
    return [CITY_CENTER.lng + dLng * Math.cos(t), CITY_CENTER.lat + dLat * Math.sin(t)];
  });
  return {
    type: "FeatureCollection" as const,
    features: [
      { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } },
      { type: "Feature" as const, properties: { label: "PUSAT KOTA" }, geometry: { type: "Point" as const, coordinates: [CITY_CENTER.lng, CITY_CENTER.lat + dLat * 0.82] } },
    ],
  };
}
