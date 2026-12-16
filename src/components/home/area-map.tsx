"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FeatureCollection, MultiPolygon } from "geojson";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ATTRACTIONS } from "@/config/map";
import { cityCenterCircle } from "@/lib/city-center";

export type MapVilla = {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  price: string;
  priceFull?: string;
  photo?: string;
  meta?: string;
  href?: string;
};

type Props = { kode: string; area: "batu" | "bumiaji" | "junrejo"; nama: string; jenis?: string; label: [number, number] };
type Wilayah = { kecamatan: FeatureCollection<MultiPolygon, Props>; desa: FeatureCollection<MultiPolygon, Props> };

/** Warna garis keliling per kecamatan (tanpa isian, seperti tanda di Google Maps). */
const LINE: Record<Props["area"], { line: string; text: string; label: string }> = {
  batu: { line: "#e5484d", text: "#b42318", label: "Kec. Batu" },
  bumiaji: { line: "#d4a20b", text: "#8a6a05", label: "Kec. Bumiaji" },
  junrejo: { line: "#f08c00", text: "#a85d00", label: "Kec. Junrejo" },
};
const COLOR_BY_AREA = ["match", ["get", "area"], "batu", LINE.batu.line, "bumiaji", LINE.bumiaji.line, LINE.junrejo.line] as const;
const TEXT_BY_AREA = ["match", ["get", "area"], "batu", LINE.batu.text, "bumiaji", LINE.bumiaji.text, LINE.junrejo.text] as const;

const KIND: Record<string, { color: string; label: string }> = {
  taman: { color: "#d9480f", label: "Taman rekreasi" },
  alam: { color: "#2f9e44", label: "Wisata alam" },
  museum: { color: "#7048e8", label: "Museum" },
  kota: { color: "#1c7ed6", label: "Pusat kota" },
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Titik label = titik pusat yang tersimpan di data wilayah. */
function labelPoints(fc: FeatureCollection<MultiPolygon, Props>): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: fc.features.map((f) => ({
      type: "Feature",
      properties: f.properties,
      geometry: { type: "Point", coordinates: [f.properties.label[1], f.properties.label[0]] },
    })),
  };
}

/**
 * Peta jalan ala Google Maps (MapLibre + OpenFreeMap, gratis tanpa kunci API),
 * bisa di-zoom dan digeser, dengan garis keliling kecamatan & desa, pin wisata berlabel, dan harga villa.
 */
export function AreaMap({ villas, variant = "home" }: { villas: MapVilla[]; variant?: "home" | "search" }) {
  const search = variant === "search";
  const el = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [layer, setLayer] = useState<"semua" | "wisata" | "villa">("semua");
  const markers = useRef<{ wisata: Marker[]; villa: Marker[]; map?: MapLibreMap }>({ wisata: [], villa: [] });

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | undefined;
    (async () => {
      const [ml, wilayah] = await Promise.all([
        import("maplibre-gl"),
        fetch("/geo/batu-wilayah.json").then((r) => r.json() as Promise<Wilayah>),
      ]);
      if (cancelled || !el.current) return;

      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      map = new ml.Map({
        container: el.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        // Mulai dari pusat kota (Alun-alun, Jatim Park, Museum Angkut); geser/zoom untuk area lain.
        center: [112.528, -7.876],
        zoom: el.current.clientWidth < 640 ? 12 : 12.8,
        minZoom: 9,
        maxZoom: 19,
        // Di beranda peta tidak menahan scroll halaman; di halaman cari peta bisa langsung digeser.
        cooperativeGestures: !search,
        attributionControl: { compact: true, customAttribution: "Batas wilayah: Kemendagri" },
        locale: {
          "CooperativeGesturesHandler.WindowsHelpText": "Tekan Ctrl + scroll untuk zoom peta",
          "CooperativeGesturesHandler.MacHelpText": "Tekan ⌘ + scroll untuk zoom peta",
          "CooperativeGesturesHandler.MobileHelpText": "Pakai dua jari untuk menggeser peta",
          "NavigationControl.ZoomIn": "Perbesar",
          "NavigationControl.ZoomOut": "Perkecil",
          "FullscreenControl.Enter": "Layar penuh",
          "FullscreenControl.Exit": "Keluar layar penuh",
        },
      });
      markers.current.map = map;
      const syncZoom = () => el.current?.classList.toggle("map-zoomed-out", map!.getZoom() < 12.3);
      map.on("zoom", syncZoom);
      syncZoom();
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-left");
      if (!search) map.addControl(new ml.FullscreenControl(), "top-left");

      // Halaman cari: arahkan peta ke villa hasil pencarian.
      if (search && villas.length) {
        const b = new ml.LngLatBounds();
        for (const v of villas) b.extend([v.lng, v.lat]);
        map.fitBounds(b, { padding: { top: 70, bottom: 50, left: 50, right: 50 }, maxZoom: 14, duration: 0 });
      }

      map.on("load", () => {
        if (!map) return;
        // Keterangan sumber peta dimulai dalam keadaan ringkas (tombol i) supaya tidak menutupi peta.
        el.current?.querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show");
        map.addSource("desa", { type: "geojson", data: wilayah.desa, promoteId: "kode" });
        map.addSource("kecamatan", { type: "geojson", data: wilayah.kecamatan });
        map.addSource("desa-label", { type: "geojson", data: labelPoints(wilayah.desa) });
        map.addSource("kec-label", { type: "geojson", data: labelPoints(wilayah.kecamatan) });

        // Isian transparan (hanya muncul tipis saat disorot) supaya peta di bawah tetap terlihat.
        map.addLayer({
          id: "desa-fill",
          type: "fill",
          source: "desa",
          paint: { "fill-color": COLOR_BY_AREA as never, "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.14, 0] },
        });
        map.addLayer({
          id: "desa-line",
          type: "line",
          source: "desa",
          paint: { "line-color": COLOR_BY_AREA as never, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 14, 2], "line-opacity": 0.7, "line-dasharray": [2, 2] },
        });
        map.addLayer({
          id: "kec-line",
          type: "line",
          source: "kecamatan",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": COLOR_BY_AREA as never, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2.5, 14, 5], "line-opacity": 0.9 },
        });
        map.addLayer({
          id: "desa-label",
          type: "symbol",
          source: "desa-label",
          minzoom: 12.5,
          layout: { "text-field": ["get", "nama"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-allow-overlap": false },
          paint: { "text-color": TEXT_BY_AREA as never, "text-halo-color": "#ffffff", "text-halo-width": 1.6 },
        });
        map.addLayer({
          id: "kec-label",
          type: "symbol",
          source: "kec-label",
          maxzoom: 12.5,
          layout: {
            "text-field": ["upcase", ["slice", ["get", "nama"], 5]],
            "text-font": ["Noto Sans Bold"],
            "text-size": 15,
            "text-letter-spacing": 0.08,
          },
          paint: { "text-color": TEXT_BY_AREA as never, "text-halo-color": "#ffffff", "text-halo-width": 2 },
        });

        // Lingkaran "pusat kota" supaya turis tahu wilayah yang dimaksud.
        map.addSource("pusat", { type: "geojson", data: cityCenterCircle() });
        map.addLayer({ id: "pusat-fill", type: "fill", source: "pusat", filter: ["==", "$type", "Polygon"], paint: { "fill-color": "#f59e0b", "fill-opacity": 0.08 } });
        map.addLayer({ id: "pusat-line", type: "line", source: "pusat", filter: ["==", "$type", "Polygon"], paint: { "line-color": "#d97706", "line-width": 2, "line-dasharray": [2, 1.5] } });
        map.addLayer({
          id: "pusat-label",
          type: "symbol",
          source: "pusat",
          filter: ["==", "$type", "Point"],
          layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-letter-spacing": 0.1 },
          paint: { "text-color": "#b45309", "text-halo-color": "#ffffff", "text-halo-width": 2 },
        });

        let hovered: string | number | undefined;
        map.on("mousemove", "desa-fill", (e) => {
          const f = e.features?.[0];
          if (!f || !map) return;
          if (hovered !== undefined) map.setFeatureState({ source: "desa", id: hovered }, { hover: false });
          hovered = f.id;
          if (hovered !== undefined) map.setFeatureState({ source: "desa", id: hovered }, { hover: true });
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", "desa-fill", () => {
          if (hovered !== undefined) map?.setFeatureState({ source: "desa", id: hovered }, { hover: false });
          hovered = undefined;
          if (map) map.getCanvas().style.cursor = "";
        });
        map.on("click", "desa-fill", (e) => {
          const p = e.features?.[0]?.properties as Props | undefined;
          if (!p || !map) return;
          new ml.Popup({ offset: 8 })
            .setLngLat(e.lngLat)
            .setHTML(
              `<b>${p.jenis === "Kelurahan" ? "Kel." : "Desa"} ${esc(p.nama)}</b><br/><span style="color:#64748b">${LINE[p.area].label}</span><br/><a href="/villa?q=${encodeURIComponent(p.nama)}" style="color:#15803d;font-weight:600">Lihat villa di sini →</a>`,
            )
            .addTo(map);
        });
      });

      // Pin wisata berlabel (seperti tempat di Google Maps).
      markers.current.wisata = ATTRACTIONS.map((a) => {
        const node = document.createElement("div");
        node.className = "map-poi";
        node.innerHTML = `<span class="map-poi-dot" style="background:${KIND[a.kind].color}"></span><span class="map-poi-name" style="color:${KIND[a.kind].color}">${esc(a.name)}</span>`;
        return new ml.Marker({ element: node, anchor: "left", offset: [-9, 0] })
          .setLngLat([a.pos[1], a.pos[0]])
          .setPopup(
            new ml.Popup({ offset: 14 }).setHTML(
              `<b>${esc(a.name)}</b><br/><span style="color:#64748b">${KIND[a.kind].label}</span><br/><a href="/villa?q=${encodeURIComponent(a.name.split(" ·")[0])}" style="color:#15803d;font-weight:600">Cari villa di dekatnya →</a>`,
            ),
          )
          .addTo(map!);
      });

      markers.current.villa = villas.map((v) => {
        const node = document.createElement("button");
        node.type = "button";
        node.className = "map-price";
        node.textContent = v.price;
        node.title = v.name;
        node.dataset.slug = v.slug;
        const marker = new ml.Marker({ element: node }).setLngLat([v.lng, v.lat]);
        if (v.photo) {
          // Kartu kecil ala Airbnb saat pin harga diklik.
          marker.setPopup(
            new ml.Popup({ offset: 16, maxWidth: "260px", className: "map-villa-popup" }).setHTML(
              `<a href="${esc(v.href ?? `/villa/${v.slug}`)}" class="map-villa-card"><img src="${esc(v.photo)}" alt="" loading="lazy"/><span class="map-villa-body"><b>${esc(v.name)}</b>${v.meta ? `<span>${esc(v.meta)}</span>` : ""}<strong>${esc(v.priceFull ?? v.price)}</strong></span></a>`,
            ),
          );
        } else {
          node.addEventListener("click", (e) => {
            e.stopPropagation();
            router.push(`/villa/${v.slug}`);
          });
        }
        return marker.addTo(map!);
      });
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [villas, router, search]);

  useEffect(() => {
    const { wisata, villa } = markers.current;
    for (const m of wisata) m.getElement().style.display = layer === "villa" ? "none" : "";
    for (const m of villa) m.getElement().style.display = layer === "wisata" ? "none" : "";
  }, [layer]);

  // Halaman cari: kartu villa yang disorot menyalakan pin harganya.
  useEffect(() => {
    if (!search) return;
    let last: HTMLElement | undefined;
    const onOver = (e: MouseEvent) => {
      const slug = (e.target as HTMLElement).closest<HTMLElement>("[data-map-slug]")?.dataset.mapSlug;
      const next = slug ? markers.current.villa.find((m) => m.getElement().dataset.slug === slug)?.getElement() : undefined;
      if (next === last) return;
      last?.classList.remove("is-active");
      next?.classList.add("is-active");
      last = next;
    };
    document.addEventListener("mouseover", onOver);
    return () => document.removeEventListener("mouseover", onOver);
  }, [search]);

  return (
    <div className={search ? "relative isolate h-full overflow-hidden bg-white lg:rounded-3xl lg:border lg:border-line" : "relative isolate overflow-hidden rounded-3xl border border-line bg-white"}>
      <div ref={el} className={search ? "h-full w-full bg-[#f2efe9]" : "h-[460px] w-full bg-[#f2efe9] sm:h-[560px]"} aria-label="Peta jalan Kota Batu dengan batas kecamatan, desa, dan tempat wisata" />
      <div className="absolute right-3 top-3 z-10 flex gap-1 rounded-full bg-white p-1 text-xs font-semibold shadow-md">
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
      <div className={`pointer-events-none absolute bottom-3 left-3 z-10 hidden rounded-2xl bg-white/95 p-3 text-xs shadow-md${search ? "" : " sm:block"}`}>
        {(Object.keys(LINE) as Props["area"][]).map((a) => (
          <p key={a} className="flex items-center gap-2 py-0.5 font-semibold">
            <span className="h-0 w-5 rounded" style={{ borderTop: `3px solid ${LINE[a].line}` }} />
            {LINE[a].label}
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
