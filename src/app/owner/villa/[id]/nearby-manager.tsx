"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2, MapPinned, Trash2 } from "lucide-react";
import { formatDistance, NEARBY_CATEGORIES } from "@/lib/nearby-labels";
import { addNearby, deleteNearby, refreshNearby } from "./actions";

type Row = { id: string; category: string; name: string; distance_m: number; source: string };

export function NearbyManager({ villaId, places, hasCoords }: { villaId: string; places: Row[]; hasCoords: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const field = "rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand-600";

  return (
    <section className="rounded-card border border-line bg-white p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Tempat terdekat</h2>
          <p className="text-sm text-muted">Tampil di bagian Lokasi: minimarket, warung, masjid, apotek, SPBU, wisata.</p>
        </div>
        <button
          type="button"
          disabled={pending || !hasCoords}
          title={hasCoords ? undefined : "Pilih titik villa di peta dulu, lalu simpan"}
          onClick={() => start(async () => setMsg(await refreshNearby(villaId)))}
          className="flex items-center gap-2 rounded-full border border-brand-600 px-4 py-2.5 text-sm font-semibold text-brand-800 disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPinned className="h-4 w-4" />} Ambil otomatis dari peta
        </button>
      </div>
      {msg && <p className={`mb-3 text-sm font-semibold ${/^(Gagal|Isi|Pilih|Server|Villa tidak)/.test(msg) ? "text-red-600" : "text-brand-800"}`} role="status">{msg}</p>}

      {NEARBY_CATEGORIES.map((c) => {
        const items = places.filter((p) => p.category === c.value);
        if (!items.length) return null;
        return (
          <div key={c.value} className="mb-3">
            <p className="text-sm font-bold">{c.label}</p>
            <ul className="divide-y divide-line text-sm">
              {items.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span>
                    {p.name} <span className="text-muted">· {formatDistance(p.distance_m)}{p.source === "manual" ? " · manual" : ""}</span>
                  </span>
                  <button type="button" disabled={pending} onClick={() => start(async () => setMsg(await deleteNearby(villaId, p.id)))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface" aria-label={`Hapus ${p.name}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {places.length === 0 && <p className="mb-3 text-sm text-muted">Belum ada. Ambil otomatis dari peta atau tambahkan manual, misalnya warung di depan villa.</p>}

      <form
        ref={form}
        action={(fd) =>
          start(async () => {
            const r = await addNearby(villaId, fd);
            setMsg(r);
            if (r === "Tempat ditambahkan.") form.current?.reset();
          })
        }
        className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4"
      >
        <select name="category" className={field} aria-label="Kategori">
          {NEARBY_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <input name="name" required maxLength={120} placeholder="Nama tempat, mis. Warung Bu Sri" aria-label="Nama tempat" className={`${field} min-w-52 flex-1`} />
        <input name="distance" required inputMode="decimal" placeholder="Jarak" aria-label="Jarak" className={`${field} w-24`} />
        <select name="unit" className={field} aria-label="Satuan"><option value="m">m</option><option value="km">km</option></select>
        <button disabled={pending} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Tambah</button>
      </form>
    </section>
  );
}
