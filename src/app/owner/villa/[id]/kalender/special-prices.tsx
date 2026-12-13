"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { PriceInput } from "@/components/price-input";
import { createClient } from "@/lib/supabase/client";
import { formatDateID, rupiah, todayWIB } from "@/lib/format";

type Special = { id: string; start_date: string; end_date: string; price_nightly: number | null; price_hourly: number | null; label: string | null };
type Villa = { id: string; rental_mode: string; price_weekday: number | null; price_hourly: number | null };

export function SpecialPrices({ villa, specials }: { villa: Villa; specials: Special[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ start: "", end: "", nightly: "", hourly: "", label: "" });
  const [err, setErr] = useState<string | null>(null);
  const sb = createClient();
  const today = todayWIB();

  function add(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!form.start || !form.end || form.end < form.start) return setErr("Isi tanggal mulai dan sampai dengan benar.");
    if (!Number(form.nightly) && !Number(form.hourly)) return setErr("Isi harganya.");
    const clash = specials.find(
      (s) => s.start_date <= form.end && s.end_date >= form.start && ((Number(form.nightly) && s.price_nightly != null) || (Number(form.hourly) && s.price_hourly != null)),
    );
    if (clash) return setErr(`Bertabrakan dengan "${clash.label ?? "Harga khusus"}" (${formatDateID(clash.start_date)} – ${formatDateID(clash.end_date)}). Hapus itu dulu atau ganti tanggalnya.`);
    start(async () => {
      const { error } = await sb.from("special_prices").insert({
        villa_id: villa.id,
        start_date: form.start,
        end_date: form.end,
        price_nightly: Number(form.nightly) || null,
        price_hourly: Number(form.hourly) || null,
        label: form.label.trim() || null,
      });
      if (error) setErr("Gagal menyimpan.");
      else setForm({ start: "", end: "", nightly: "", hourly: "", label: "" });
      router.refresh();
    });
  }

  const input = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base font-normal sm:text-sm";
  return (
    <section className="rounded-card border border-line bg-white p-5">
      <h2 id="harga-khusus" className="scroll-mt-32 text-lg font-bold">Harga khusus</h2>
      <p className="mb-4 text-sm text-muted">
        Mengalahkan harga dasar ({villa.rental_mode !== "hourly" ? `${rupiah(villa.price_weekday)}/malam` : ""}
        {villa.rental_mode === "both" ? ", " : ""}
        {villa.rental_mode !== "nightly" ? `${rupiah(villa.price_hourly)}/jam` : ""}) pada tanggal tertentu, misal Nataru atau libur panjang.
      </p>
      {specials.length > 0 && (
        <ul className="mb-5 divide-y divide-line rounded-xl border border-line">
          {specials.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span>
                <b>{s.label ?? "Harga khusus"}</b> · {formatDateID(s.start_date)} – {formatDateID(s.end_date)} ·{" "}
                {s.price_nightly != null && `${rupiah(s.price_nightly)}/malam `}
                {s.price_hourly != null && `${rupiah(s.price_hourly)}/jam`}
              </span>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  confirm("Hapus harga khusus ini?") &&
                  start(async () => {
                    const { error } = await sb.from("special_prices").delete().eq("id", s.id);
                    setErr(error ? "Gagal menghapus. Coba lagi." : null);
                    router.refresh();
                  })
                }
                className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface"
                aria-label="Hapus harga khusus"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <label className="text-sm font-semibold">Mulai<input type="date" min={today} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} className={input} /></label>
        <label className="text-sm font-semibold">Sampai<input type="date" min={form.start || today} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} className={input} /></label>
        {villa.rental_mode !== "hourly" && (
          <label className="text-sm font-semibold">Harga/malam<PriceInput value={form.nightly} onChange={(v) => setForm({ ...form, nightly: v })} className={input} /></label>
        )}
        {villa.rental_mode !== "nightly" && (
          <label className="text-sm font-semibold">Harga/jam<PriceInput value={form.hourly} onChange={(v) => setForm({ ...form, hourly: v })} className={input} /></label>
        )}
        <label className="text-sm font-semibold">Label<input placeholder="Nataru" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} maxLength={40} className={input} /></label>
        <button disabled={pending} className="h-11 rounded-full bg-brand-600 px-5 font-semibold text-white disabled:opacity-50">Tambah</button>
      </form>
      {err && <p className="mt-2 text-sm text-red-600" role="alert">{err}</p>}
    </section>
  );
}
