import "server-only";

export type NearbyCategory = "harian" | "makan" | "ibadah" | "kesehatan" | "transportasi" | "wisata";
export type NearbyPlace = { category: NearbyCategory; name: string; distance_m: number };

const ENDPOINTS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const LIMIT: Record<NearbyCategory, number> = { harian: 6, makan: 6, ibadah: 4, kesehatan: 4, transportasi: 4, wisata: 8 };

function categorize(t: Record<string, string>): NearbyCategory | null {
  if (t.shop === "convenience" || t.shop === "supermarket" || t.amenity === "atm" || t.amenity === "marketplace") return "harian";
  if (["restaurant", "cafe", "fast_food", "food_court"].includes(t.amenity)) return "makan";
  if (t.amenity === "place_of_worship") return "ibadah";
  if (["pharmacy", "clinic", "hospital", "doctors"].includes(t.amenity)) return "kesehatan";
  if (t.amenity === "fuel" || t.amenity === "bus_station" || t.railway === "station") return "transportasi";
  if (t.tourism) return "wisata";
  return null;
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return Math.round(2 * r * Math.asin(Math.sqrt(a)));
}

/** Ambil tempat terdekat dari OpenStreetMap (Overpass). Jarak = garis lurus. */
export async function fetchNearbyFromOSM(lat: number, lng: number): Promise<NearbyPlace[]> {
  const near = `around:3000,${lat},${lng}`;
  const query = `[out:json][timeout:25];
(
  nwr(${near})[shop~"^(convenience|supermarket)$"];
  nwr(${near})[amenity~"^(atm|marketplace|restaurant|cafe|fast_food|food_court|place_of_worship|pharmacy|clinic|hospital|doctors|fuel|bus_station)$"];
  nwr(around:8000,${lat},${lng})[railway=station];
  nwr(around:10000,${lat},${lng})[tourism~"^(attraction|theme_park|viewpoint|zoo|museum)$"][name];
);
out center tags;`;

  let elements: { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }[] | null = null;
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        body: "data=" + encodeURIComponent(query),
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "villa-directory/1.0" },
        signal: AbortSignal.timeout(30000),
        cache: "no-store",
      });
      const text = await res.text();
      if (!res.ok || !text.startsWith("{")) continue;
      elements = JSON.parse(text).elements;
      break;
    } catch {
      // coba server berikutnya
    }
  }
  if (!elements) throw new Error("overpass_unavailable");

  const best = new Map<string, NearbyPlace>();
  for (const e of elements) {
    const t = e.tags ?? {};
    const name = (t.name || t.brand || "").trim();
    const cat = categorize(t);
    const plat = e.lat ?? e.center?.lat;
    const plng = e.lon ?? e.center?.lon;
    if (!name || !cat || plat == null || plng == null) continue;
    const d = haversine(lat, lng, plat, plng);
    const key = `${cat}|${name.toLowerCase()}`;
    const prev = best.get(key);
    if (!prev || d < prev.distance_m) best.set(key, { category: cat, name: name.slice(0, 120), distance_m: d });
  }

  const out: NearbyPlace[] = [];
  for (const cat of Object.keys(LIMIT) as NearbyCategory[]) {
    out.push(...[...best.values()].filter((p) => p.category === cat).sort((a, b) => a.distance_m - b.distance_m).slice(0, LIMIT[cat]));
  }
  return out;
}
