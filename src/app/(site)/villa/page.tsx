import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchBar } from "@/components/search-bar";
import { VillaCard } from "@/components/villa-card";
import { ClearFilters, FilterBar } from "@/components/filter-bar";
import { TrackOnMount } from "@/components/track-on-mount";
import { listFacilities, listVillas, parseFilters } from "@/lib/villas";
import { areaLabel, formatDateID } from "@/lib/format";
import { toMapVillas } from "@/lib/map-villas";
import { AreaMapLazy } from "@/components/home/area-map-lazy";
import { MapScrollButton } from "@/components/map-scroll-button";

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
  if (f.mode === "hourly") carry.set("mode", "hourly");
  const query = carry.size ? `?${carry}` : "";

  const summary = [
    f.area ? areaLabel(f.area) : f.center ? null : "Semua area",
    f.center ? "Pusat kota (3 km dari Alun-alun)" : null,
    f.checkIn ? `${formatDateID(f.checkIn, { day: "numeric", month: "short" })}${f.checkOut ? ` – ${formatDateID(f.checkOut, { day: "numeric", month: "short" })}` : ""}` : null,
    f.guests ? `${f.guests}+ orang` : null,
    f.mode ? (f.mode === "hourly" ? "Sewa per jam" : "Sewa per malam") : null,
  ].filter(Boolean);

  const filtered = Boolean(f.q || f.area || f.min || f.max || f.guests || f.checkIn || f.facilities?.length || f.bedrooms || f.mode || f.center);

  const mapVillas = toMapVillas(villas, query, f.mode);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-3 sm:px-6 lg:pt-5">
      <div className="mb-3">
        <Suspense>
          {/* key: isian ikut berubah saat pencarian dihapus atau diganti dari tempat lain */}
          <SearchBar key={[f.q, f.checkIn, f.checkOut, f.guests].join("|")} compact initial={{ q: f.q, checkIn: f.checkIn, checkOut: f.checkOut, guests: f.guests }} />
        </Suspense>
      </div>
      <Suspense>
        <FilterBar facilities={facilities} />
      </Suspense>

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

      {/* HP: peta di atas, daftar villa seperti panel yang ditarik naik. Desktop: peta di kiri, daftar di kanan. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-8 lg:pt-5">
        <div className="sticky top-[121px] z-0 -mx-4 h-[46svh] overflow-hidden sm:-mx-6 lg:top-[137px] lg:mx-0 lg:h-[calc(100svh-153px)]">
          <AreaMapLazy villas={mapVillas} variant="search" />
        </div>

        <section className="relative z-10 -mx-4 -mt-6 rounded-t-3xl bg-white px-4 pb-12 pt-2.5 shadow-[0_-8px_24px_rgb(0_0_0/0.12)] sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-0 lg:rounded-none lg:px-0 lg:pt-0 lg:shadow-none">
          <span className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line lg:hidden" aria-hidden />
          <div className="mb-4 text-center lg:mb-5 lg:text-left">
            <h1 className="text-base font-bold tracking-tight lg:text-2xl lg:font-extrabold">
              {f.q ? <>{villas.length} villa untuk &ldquo;{f.q}&rdquo;</> : <>{villas.length} villa tersedia</>}
            </h1>
            <p className="text-xs text-muted lg:text-sm">{summary.join(" · ")}</p>
          </div>

          {villas.length ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-2">
              {villas.map((v, i) => (
                <div key={v.id} data-map-slug={v.slug} className="min-w-0">
                  <VillaCard villa={v} query={query} mode={f.mode} priority={i < 4} />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 rounded-card bg-surface px-6 py-16 text-center">
              <h2 className="text-xl font-bold">Belum ada villa yang cocok</h2>
              <p className="max-w-md text-muted">Coba kata lain (misalnya nama daerah atau fasilitas), ubah tanggal, atau kurangi filter.</p>
              <ClearFilters />
            </div>
          )}
        </section>
      </div>
      <MapScrollButton />
    </div>
  );
}
