"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { inBatu } from "@/lib/wa";

const CENTER: [number, number] = [112.528, -7.876];

/** Pilih titik villa: ketuk peta, geser pin, pakai GPS, atau tempel koordinat dari Google Maps. */
export function LocationPicker({ lat, lng, onChange }: { lat: string; lng: string; onChange: (lat: string, lng: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const ref = useRef<{ map?: MapLibreMap; marker?: Marker }>({});
  const cb = useRef(onChange);
  const [msg, setMsg] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const [failed, setFailed] = useState(false);
  const start = useRef({ lat: Number(lat), lng: Number(lng), has: lat !== "" && lng !== "" });

  useEffect(() => {
    cb.current = onChange;
  });

  useEffect(() => {
    let off = false;
    const r = ref.current;
    (async () => {
      const ml = await import("maplibre-gl");
      if (off || !el.current) return;
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      const s = start.current;
      const map = new ml.Map({
        container: el.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: s.has ? [s.lng, s.lat] : CENTER,
        zoom: s.has ? 16 : 12,
        attributionControl: { compact: true },
      });
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      const marker = new ml.Marker({ color: "#059669", draggable: true });
      if (s.has) marker.setLngLat([s.lng, s.lat]).addTo(map);
      const put = (p: { lat: number; lng: number }) => cb.current(p.lat.toFixed(6), p.lng.toFixed(6));
      map.on("click", (e) => {
        marker.setLngLat(e.lngLat).addTo(map);
        put(e.lngLat);
      });
      marker.on("dragend", () => put(marker.getLngLat()));
      r.map = map;
      r.marker = marker;
    })().catch(() => setFailed(true));
    return () => {
      off = true;
      r.map?.remove();
      r.map = undefined;
    };
  }, []);

  function go(la: number, ln: number) {
    if (!inBatu(la, ln)) {
      setMsg("Titik itu di luar Kota Batu. Periksa lagi.");
      return;
    }
    setMsg(null);
    onChange(la.toFixed(6), ln.toFixed(6));
    if (ref.current.map) {
      ref.current.marker?.setLngLat([ln, la]).addTo(ref.current.map);
      ref.current.map.jumpTo({ center: [ln, la], zoom: 17 });
    }
  }

  function fromPaste(v: string) {
    setPaste(v);
    const m = v.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? v.match(/(-?\d{1,2}\.\d{3,})\s*(?:,|%2C)\s*\+?(-?\d{2,3}\.\d{3,})/i);
    if (m) go(Number(m[1]), Number(m[2]));
    else if (/goo\.gl/.test(v)) setMsg("Link pendek tidak bisa dibaca. Di Google Maps, tekan lama titik villa lalu salin angka koordinatnya.");
  }

  return (
    <div className="space-y-3">
      <div ref={el} className="h-72 w-full overflow-hidden rounded-2xl border border-line bg-surface" role="application" aria-label="Peta untuk memilih titik villa" />
      {failed && <p className="text-sm text-accent-700">Peta tidak bisa dimuat. Pakai tombol lokasi atau tempel koordinat.</p>}
      <p className="text-sm">
        {lat && lng ? <span className="font-semibold text-brand-800">Titik dipilih: {lat}, {lng}. Geser pin bila kurang pas.</span> : <span className="text-muted">Ketuk peta tepat di lokasi villa.</span>}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => {
            if (!navigator.geolocation) return setMsg("Perangkat ini tidak mendukung GPS. Ketuk peta saja.");
            navigator.geolocation.getCurrentPosition(
              (p) => go(p.coords.latitude, p.coords.longitude),
              () => setMsg("Lokasi tidak bisa diambil. Ketuk peta atau tempel koordinat."),
              { enableHighAccuracy: true, timeout: 15_000 },
            );
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-ink px-4 py-2 text-sm font-semibold"
        >
          <LocateFixed className="h-4 w-4" /> Saya sedang di villa
        </button>
        <input value={paste} onChange={(e) => fromPaste(e.target.value)} placeholder="Atau tempel koordinat Google Maps" aria-label="Koordinat Google Maps" className="w-full rounded-xl border border-line px-3 py-2 text-base outline-none focus:border-brand-600 sm:text-sm" />
      </div>
      {msg && <p className="text-sm text-red-600" role="alert">{msg}</p>}
    </div>
  );
}
