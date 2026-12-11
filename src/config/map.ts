/**
 * Titik peta beranda. Koordinat wisata dari OpenStreetMap (diperiksa Des 2026);
 * pusat kecamatan dipakai untuk daftar "wisata dekat"; batas resmi ada di public/geo/batu-wilayah.json (Kemendagri).
 */
export const AREA_ZONES = [
  { value: "bumiaji", label: "Kec. Bumiaji", center: [-7.822, 112.527] as [number, number], radius: 3200, desc: "Kebun apel, Selecta, Coban Talun" },
  { value: "batu", label: "Kec. Batu", center: [-7.874, 112.512] as [number, number], radius: 2800, desc: "Alun-alun, Jatim Park, Museum Angkut" },
  { value: "junrejo", label: "Kec. Junrejo", center: [-7.905, 112.553] as [number, number], radius: 2400, desc: "Lebih tenang, dekat Malang" },
] as const;

export const ATTRACTIONS: { name: string; kind: "taman" | "alam" | "museum" | "kota"; pos: [number, number] }[] = [
  { name: "Alun-Alun Kota Batu", kind: "kota", pos: [-7.87136, 112.52665] },
  { name: "Jatim Park 1", kind: "taman", pos: [-7.88419, 112.52492] },
  { name: "Jatim Park 2 · Batu Secret Zoo", kind: "taman", pos: [-7.8882, 112.52923] },
  { name: "Jatim Park 3", kind: "taman", pos: [-7.8981, 112.55324] },
  { name: "Museum Angkut", kind: "museum", pos: [-7.87883, 112.52014] },
  { name: "Batu Night Spectacular", kind: "taman", pos: [-7.89652, 112.53485] },
  { name: "Predator Fun Park", kind: "taman", pos: [-7.91273, 112.54751] },
  { name: "Taman Rekreasi Selecta", kind: "taman", pos: [-7.81923, 112.52634] },
  { name: "Wana Wisata Coban Talun", kind: "alam", pos: [-7.8014, 112.5155] },
  { name: "Wisata Petik Apel", kind: "alam", pos: [-7.79084, 112.53888] },
  { name: "Gunung Banyak (Paralayang)", kind: "alam", pos: [-7.85535, 112.4965] },
  { name: "Omah Kayu & Taman Langit", kind: "alam", pos: [-7.85492, 112.49731] },
  { name: "Coban Rais Flower Garden", kind: "alam", pos: [-7.90687, 112.50998] },
  { name: "Songgoriti", kind: "alam", pos: [-7.86632, 112.49236] },
  { name: "Museum HAM Omah Munir", kind: "museum", pos: [-7.8458, 112.52848] },
];
