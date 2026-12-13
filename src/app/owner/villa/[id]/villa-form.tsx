"use client";

import { useActionState, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { CustomFacilities } from "@/components/custom-facilities";
import { RentalModeSwitches } from "@/components/rental-mode-switches";
import type { RentalMode } from "@/lib/types";
import { saveVilla, type SaveState } from "./actions";

type Villa = Record<string, unknown> & { id: string };

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function VillaForm({
  villa,
  waNumber,
  facilities,
  chosen,
  custom,
}: {
  villa: Villa;
  waNumber: string;
  facilities: { id: number; name: string }[];
  chosen: number[];
  custom: string[];
}) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveVilla.bind(null, villa.id), undefined);
  const [mode, setMode] = useState(villa.rental_mode as RentalMode);
  const [extra, setExtra] = useState(custom);
  const facilityGrid = useRef<HTMLDivElement>(null);
  const v = (k: string) => (villa[k] == null ? "" : String(villa[k]));
  const input = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base font-normal outline-none focus:border-brand-600";

  return (
    <form action={action} className="space-y-6">
      <section className="space-y-4 rounded-card border border-line bg-white p-5">
        <h2 className="text-lg font-bold">Info utama</h2>
        <Field label="Nama villa" hint="Perubahan nama perlu persetujuan admin.">
          <input name="name" defaultValue={v("name")} required maxLength={80} className={input} />
        </Field>
        <Field label="Deskripsi">
          <textarea name="description" defaultValue={v("description")} rows={5} maxLength={3000} className={input} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Kapasitas (orang)"><input name="capacity" type="number" min={1} defaultValue={v("capacity")} required className={input} /></Field>
          <Field label="Kamar tidur"><input name="bedrooms" type="number" min={0} defaultValue={v("bedrooms")} className={input} /></Field>
          <Field label="Kamar mandi"><input name="bathrooms" type="number" min={0} defaultValue={v("bathrooms")} className={input} /></Field>
        </div>
        <Field label="Aturan villa" hint="Satu aturan per baris.">
          <textarea name="rules" defaultValue={v("rules")} rows={4} maxLength={2000} className={input} />
        </Field>
      </section>

      <section className="space-y-4 rounded-card border border-line bg-white p-5">
        <h2 className="text-lg font-bold">Mode sewa & harga</h2>
        <input type="hidden" name="rental_mode" value={mode} />
        <RentalModeSwitches
          mode={mode}
          onChange={setMode}
          nightly={
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Harga weekday / malam (Rp)"><input name="price_weekday" type="number" min={0} defaultValue={v("price_weekday")} className={input} /></Field>
              <Field label="Harga weekend / malam (Rp)" hint="Jumat & Sabtu malam. Kosongkan bila sama."><input name="price_weekend" type="number" min={0} defaultValue={v("price_weekend")} className={input} /></Field>
            </div>
          }
          hourly={
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Harga / jam (Rp)"><input name="price_hourly" type="number" min={0} defaultValue={v("price_hourly")} className={input} /></Field>
              <Field label="Minimal jam sewa"><input name="min_hours" type="number" min={1} max={24} defaultValue={v("min_hours") || "3"} className={input} /></Field>
              <Field label="Jam buka"><input name="open_time" type="time" step={3600} defaultValue={v("open_time").slice(0, 5) || "08:00"} className={input} /></Field>
              <Field label="Jam tutup"><input name="close_time" type="time" step={3600} defaultValue={v("close_time").slice(0, 5) || "22:00"} className={input} /></Field>
            </div>
          }
        />
      </section>

      <section className="space-y-4 rounded-card border border-line bg-white p-5">
        <h2 className="text-lg font-bold">Lokasi & kontak</h2>
        <Field label="Nomor WhatsApp tujuan" hint="Tidak pernah tampil di halaman publik. Perubahan perlu persetujuan admin.">
          <input name="wa_number" defaultValue={waNumber} inputMode="tel" placeholder="081234567890" className={input} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Desa / kelurahan"><input name="village" defaultValue={v("village")} className={input} /></Field>
          <Field label="Alamat lengkap" hint="Hanya untuk admin; tamu mendapat alamat dari owner."><input name="address" defaultValue={v("address")} className={input} /></Field>
          <Field label="Latitude"><input name="latitude" defaultValue={v("latitude")} inputMode="decimal" className={input} /></Field>
          <Field label="Longitude"><input name="longitude" defaultValue={v("longitude")} inputMode="decimal" className={input} /></Field>
        </div>
        <Field label="URL kalender iCal (opsional)" hint="Dari Airbnb/Booking.com. Sinkronisasi otomatis menyusul.">
          <input name="ical_url" defaultValue={v("ical_url")} type="url" className={input} />
        </Field>
      </section>

      <section className="rounded-card border border-line bg-white p-5">
        <h2 className="mb-3 text-lg font-bold">Fasilitas</h2>
        <div ref={facilityGrid} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {facilities.map((f) => (
            <label key={f.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="facility" value={f.id} defaultChecked={chosen.includes(f.id)} className="h-5 w-5 accent-brand-600" />
              {f.name}
            </label>
          ))}
        </div>
        {extra.map((name) => <input key={name} type="hidden" name="custom_facility" value={name} />)}
        <CustomFacilities
          items={extra}
          onChange={setExtra}
          standard={facilities}
          onStandard={(id) => {
            const box = facilityGrid.current?.querySelector<HTMLInputElement>(`input[value="${id}"]`);
            if (box) box.checked = true;
          }}
        />
      </section>

      <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-surface py-4">
        <p className={`text-sm ${state?.error ? "text-red-600" : "text-brand-800"}`} role="status">{state?.error ?? state?.ok}</p>
        <button disabled={pending} className="flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white disabled:opacity-60">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
        </button>
      </div>
    </form>
  );
}
