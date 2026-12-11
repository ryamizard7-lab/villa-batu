"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Feature, FeatureCollection, MultiPolygon } from "geojson";
import "leaflet/dist/leaflet.css";
import { ATTRACTIONS } from "@/config/map";

export type MapVilla = { slug: string; name: string; lat: number; lng: number; price: string };

type Props = { kode: string; area: "batu" | "bumiaji" | "junrejo"; nama: string; jenis?: string; label: [number, number] };
type Wilayah = { kecamatan: FeatureCollection<MultiPolygon, Props>; desa: FeatureCollection<MultiPolygon, Props> };

/** Warna lembut per kecamatan; tiap desa diberi variasi terang-gelap tipis. */
const PALETTE: Record<Props["area"], { fills: string[]; line: string; text: string }> = {
  batu: { fills: ["#c4e5cc", "#a9d7b6", "#dbefe0"], line: "#6fa982", text: "#2f6b45" },
  bumiaji: { fills: ["#cbe0f5", "#aecbec", "#e1ecf9"], line: "#7a9fc6", text: "#34587f" },
  junrejo: { fills: ["#f5ddbd", "#ecc796", "#fae9d4"], line: "#cfa06a", text: "#86592a" },
};

const KIND: Record<string, { color: string; label: string }> = {
  taman: { color: "#e48a8a", label: "Taman rekreasi" },
  alam: { color: "#7cb98f", label: "Wisata alam" },
  museum: { color: "#9a8fd1", label: "Museum" },
  kota: { color: "#e3b25f", label: "Pusat kota" },
};

function pin(color: string) {
  return `<span style="background:${color}" class="block h-6 w-6 -rotate-45 rounded-[50%_50%_50%_0] border-2 border-white shadow-md"><span class="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"></span></span>`;
}

/** Peta Kota Batu: batas resmi kecamatan & desa (Kemendagri), warna lembut, label nama, pin wisata, dan harga villa. */
export function AreaMap({ villas }: { villas: MapVilla[] }) {
  const el = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [layer, setLayer] = useState<"semua" | "wisata" | "villa">("semua");
  const groups = useRef<{ wisata?: import("leaflet").LayerGroup; villa?: import("leaflet").LayerGroup; map?: import("leaflet").Map }>({});

  useEffect(() => {
    let cancelled = false;
    let map: import("leaflet").Map | undefined;
    (async () => {
      const [L, wilayah] = await Promise.all([
        import("leaflet").then((m) => m.default),
        fetch("/geo/batu-wilayah.json").then((r) => r.json() as Promise<Wilayah>),
      ]);
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, zoomSnap: 0.25 });
      groups.current.map = map;
      map.createPane("labels");
      map.getPane("labels")!.style.zIndex = "650";
      map.getPane("labels")!.style.pointerEvents = "none";
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        className: "map-soft-tiles",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Batas wilayah: Kemendagri',
      }).addTo(map);

      // Desa: isi warna lembut + garis putih putus-putus.
      const counter: Record<string, number> = {};
      const desa = L.geoJSON(wilayah.desa, {
        style: (f) => {
          const p = (f as Feature<MultiPolygon, Props>).properties;
          const i = (counter[p.area] = (counter[p.area] ?? -1) + 1);
          return { fillColor: PALETTE[p.area].fills[i % 3], fillOpacity: 0.8, color: "#ffffff", weight: 1.6, dashArray: "4 3" };
        },
        onEachFeature: (f, lyr) => {
          const p = f.properties as Props;
          lyr.bindTooltip(`<b>${p.jenis === "Kelurahan" ? "Kel." : "Desa"} ${p.nama}</b><br/>Kec. ${p.area[0].toUpperCase() + p.area.slice(1)}`, { sticky: true });
          lyr.on({
            mouseover: (e) => e.target.setStyle({ fillOpacity: 0.9 }),
            mouseout: (e) => e.target.setStyle({ fillOpacity: 0.8 }),
            click: () => router.push(`/villa?q=${encodeURIComponent(p.nama)}`),
          });
        },
      }).addTo(map);

      // Kecamatan: garis tegas tapi lembut, tanpa isi.
      L.geoJSON(wilayah.kecamatan, {
        interactive: false,
        style: (f) => ({ fill: false, color: PALETTE[(f as Feature<MultiPolygon, Props>).properties.area].line, weight: 2.5 }),
      }).addTo(map);

      // Label kecamatan (selalu) dan desa (saat diperbesar).
      const kecLabels = L.layerGroup(
        wilayah.kecamatan.features.map((f) =>
          L.marker(f.properties.label, {
            interactive: false,
            pane: "labels",
            icon: L.divIcon({
              className: "",
              html: `<span style="color:${PALETTE[f.properties.area].text}" class="map-label -translate-x-1/2 -translate-y-1/2 text-[15px] font-extrabold uppercase tracking-wide">${f.properties.nama.replace("Kec. ", "")}</span>`,
              iconSize: [0, 0],
            }),
          }),
        ),
      ).addTo(map);
      const desaLabels = L.layerGroup(
        wilayah.desa.features.map((f) =>
          L.marker(f.properties.label, {
            interactive: false,
            pane: "labels",
            icon: L.divIcon({
              className: "",
              html: `<span style="color:${PALETTE[f.properties.area].text}" class="map-label -translate-x-1/2 -translate-y-1/2 text-[11px] font-semibold">${f.properties.nama}</span>`,
              iconSize: [0, 0],
            }),
          }),
        ),
      );
      const syncLabels = () => {
        const z = map!.getZoom();
        if (z >= 12.5) {
          if (!map!.hasLayer(desaLabels)) desaLabels.addTo(map!);
          if (map!.hasLayer(kecLabels)) map!.removeLayer(kecLabels);
        } else {
          if (map!.hasLayer(desaLabels)) map!.removeLayer(desaLabels);
          if (!map!.hasLayer(kecLabels)) kecLabels.addTo(map!);
        }
      };
      map.on("zoomend", syncLabels);
      map.fitBounds(desa.getBounds(), { padding: [8, 8] });
      syncLabels();

      const wisata = L.layerGroup(
        ATTRACTIONS.map((a) =>
          L.marker(a.pos, {
            title: a.name,
            icon: L.divIcon({ className: "", html: pin(KIND[a.kind].color), iconSize: [24, 24], iconAnchor: [12, 26] }),
          }).bindPopup(`<b>${a.name}</b><br/><span style="color:#64748b">${KIND[a.kind].label}</span><br/><a href="/villa?q=${encodeURIComponent(a.name.split(" ·")[0])}">Cari villa di dekatnya →</a>`),
        ),
      ).addTo(map);

      const villa = L.layerGroup(
        villas.map((v) =>
          L.marker([v.lat, v.lng], {
            title: v.name,
            icon: L.divIcon({
              className: "",
              html: `<span class="whitespace-nowrap rounded-full border border-black/10 bg-white px-2 py-1 text-xs font-bold text-ink shadow-md">${v.price}</span>`,
              iconSize: [0, 0],
              iconAnchor: [24, 12],
            }),
          }).bindPopup(`<b>${v.name}</b><br/><a href="/villa/${v.slug}">Lihat villa →</a>`),
        ),
      ).addTo(map);
      groups.current.wisata = wisata;
      groups.current.villa = villa;
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [villas, router]);

  useEffect(() => {
    const { map, wisata, villa } = groups.current;
    if (!map || !wisata || !villa) return;
    for (const [g, show] of [
      [wisata, layer !== "villa"],
      [villa, layer !== "wisata"],
    ] as const) {
      if (show && !map.hasLayer(g)) g.addTo(map);
      if (!show && map.hasLayer(g)) map.removeLayer(g);
    }
  }, [layer]);

  return (
    <div className="relative isolate overflow-hidden rounded-3xl border border-line">
      <div ref={el} className="h-[420px] w-full bg-[#eef2ee] sm:h-[520px]" aria-label="Peta wilayah kecamatan, desa, dan wisata Kota Batu" />
      <div className="absolute right-3 top-3 z-[1000] flex gap-1 rounded-full bg-white p-1 text-xs font-semibold shadow-md">
        {(["semua", "wisata", "villa"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setLayer(k)}
            className={`rounded-full px-3 py-1.5 capitalize ${layer === k ? "bg-ink text-white" : "text-ink hover:bg-surface"}`}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="absolute bottom-6 left-3 z-[1000] hidden rounded-2xl bg-white/95 p-3 text-xs shadow-md sm:block">
        {(Object.keys(PALETTE) as Props["area"][]).map((a) => (
          <p key={a} className="flex items-center gap-2 py-0.5 font-semibold">
            <span className="h-3 w-4 rounded" style={{ background: PALETTE[a].fills[0], border: `1.5px solid ${PALETTE[a].line}` }} />
            Kec. {a[0].toUpperCase() + a.slice(1)}
          </p>
        ))}
        <div className="mt-1.5 border-t border-line pt-1.5">
          {Object.values(KIND).map((k) => (
            <p key={k.label} className="flex items-center gap-2 py-0.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: k.color }} /> {k.label}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
