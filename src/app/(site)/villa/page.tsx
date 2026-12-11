import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchBar } from "@/components/search-bar";
import { VillaCard } from "@/components/villa-card";
import { ClearFilters, FilterBar } from "@/components/filter-bar";
import { TrackOnMount } from "@/components/track-on-mount";
import { listFacilities, listVillas, parseFilters } from "@/lib/villas";
import { areaLabel, formatDateID } from "@/lib/format";

export const metadata: Metadata = {
  title: "Cari villa di Kota Batu",
  description: "Daftar villa di Batu, Bumiaji, dan Junrejo. Cari dengan kata, filter area, harga, kapasitas, dan tanggal kosong.",
};

export default async function VillaListPage({ searchParams }: PageProps<"/villa">) {
  const sp = await searchParams;
  const f = parseFilters(sp);
  const [villas, facilities] = await Promise.all([listVillas(f), listFacilities()]);

  // Tanggal & jumlah tamu ikut ke halaman detail supaya form terisi.
  const carry = new URLSearchParams();
  if (f.checkIn) carry.set("checkin", f.checkIn);
  if (f.checkOut) carry.set("checkout", f.checkOut);
  if (f.guests) carry.set("tamu", String(f.guests));
  const query = carry.size ? `?${carry}` : "";

  const summary = [
    f.area ? areaLabel(f.area) : "Semua area",
    f.checkIn ? `${formatDateID(f.checkIn, { day: "numeric", month: "short" })}${f.checkOut ? ` – ${formatDateID(f.checkOut, { day: "numeric", month: "short" })}` : ""}` : null,
    f.guests ? `${f.guests}+ orang` : null,
  ].filter(Boolean);

  const filtered = Boolean(f.q || f.area || f.min || f.max || f.guests || f.checkIn || f.facilities?.length || f.bedrooms || f.mode);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6">
      <div className="mb-3">
        <Suspense>
          <SearchBar compact initial={{ q: f.q, checkIn: f.checkIn, checkOut: f.checkOut, guests: f.guests }} />
        </Suspense>
      </div>
      <Suspense>
        <FilterBar facilities={facilities} />
      </Suspense>

      <div className="mb-5 mt-5">
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
          {f.q ? <>{villas.length} villa untuk &ldquo;{f.q}&rdquo;</> : <>{villas.length} villa tersedia</>}
        </h1>
        <p className="text-sm text-muted">{summary.join(" · ")}</p>
      </div>

      {filtered && (
        <TrackOnMount
          type="search"
          props={{
            kata: f.q ?? null,
            area: f.area ?? null,
            harga_min: f.min ?? null,
            harga_max: f.max ?? null,
            kapasitas: f.guests ?? null,
            tanggal: f.checkIn ?? null,
            jumlah_hasil: villas.length,
          }}
        />
      )}

      {villas.length ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 pb-12 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 xl:grid-cols-4">
          {villas.map((v, i) => (
            <VillaCard key={v.id} villa={v} query={query} priority={i < 4} />
          ))}
        </div>
      ) : (
        <div className="mb-12 flex flex-col items-center gap-4 rounded-card bg-surface px-6 py-16 text-center">
          <h2 className="text-xl font-bold">Belum ada villa yang cocok</h2>
          <p className="max-w-md text-muted">Coba kata lain (misalnya nama daerah atau fasilitas), ubah tanggal, atau kurangi filter.</p>
          <ClearFilters />
        </div>
      )}
    </div>
  );
}
