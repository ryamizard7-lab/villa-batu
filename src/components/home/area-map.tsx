"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import "leaflet/dist/leaflet.css";
import { AREA_ZONES, ATTRACTIONS } from "@/config/map";

export type MapVilla = { slug: string; name: string; lat: number; lng: number; price: string };

const KIND_EMOJI: Record<string, string> = { taman: "🎡", alam: "🌄", museum: "🏛️", kota: "📍" };
const ZONE_COLOR: Record<string, string> = { batu: "#16a34a", bumiaji: "#0d9488", junrejo: "#d97706" };

/** Peta Kota Batu: batas kota, zona kecamatan, titik wisata, dan villa. Pakai Leaflet + OpenStreetMap (gratis). */
export function AreaMap({ villas }: { villas: MapVilla[] }) {
  const el = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [layer, setLayer] = useState<"semua" | "wisata" | "villa">("semua");
  const groups = useRef<{ wisata?: import("leaflet").LayerGroup; villa?: import("leaflet").LayerGroup; map?: import("leaflet").Map }>({});

  useEffect(() => {
    let cancelled = false;
    let map: import("leaflet").Map | undefined;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true }).setView([-7.86, 112.525], 12);
      groups.current.map = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      fetch("/geo/kota-batu.json")
        .then((r) => r.json())
        .then((geo) => {
          if (cancelled || !map) return;
          L.geoJSON(geo, { style: { color: "#14532d", weight: 2, dashArray: "6 4", fillOpacity: 0.03 }, interactive: false }).addTo(map);
        })
        .catch(() => {});

      for (const z of AREA_ZONES) {
        const c = ZONE_COLOR[z.value];
        L.circle(z.center, { radius: z.radius, color: c, weight: 1.5, fillColor: c, fillOpacity: 0.14 })
          .addTo(map)
          .bindTooltip(`<b>${z.label}</b><br/>${z.desc}<br/><u>Klik untuk lihat villa</u>`, { sticky: true })
          .on("click", () => router.push(`/villa?area=${z.value}`));
        L.marker(z.center, {
          interactive: false,
          icon: L.divIcon({
            className: "",
            html: `<span style="background:${c}" class="whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-white shadow">${z.label.replace("Kec. ", "")}</span>`,
            iconSize: [0, 0],
          }),
        }).addTo(map);
      }

      const wisata = L.layerGroup(
        ATTRACTIONS.map((a) =>
          L.marker(a.pos, {
            title: a.name,
            icon: L.divIcon({
              className: "",
              html: `<span class="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-white text-base shadow-md">${KIND_EMOJI[a.kind]}</span>`,
              iconSize: [32, 32],
              iconAnchor: [16, 16],
            }),
          }).bindPopup(`<b>${a.name}</b><br/><a href="/villa?q=${encodeURIComponent(a.name.split(" ·")[0])}">Cari villa di dekatnya →</a>`),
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
      <div ref={el} className="h-[380px] w-full bg-surface sm:h-[460px]" aria-label="Peta area kecamatan dan wisata Kota Batu" />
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
    </div>
  );
}
