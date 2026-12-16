import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Star } from "lucide-react";
import type { PublicVilla } from "@/lib/types";
import { areaLabel, cn, photoUrl, rupiah, startingPrice } from "@/lib/format";
import { FavoriteButton } from "./favorite-button";
import { formatKm, kmToCenter } from "@/lib/city-center";

/** Kartu villa ala Airbnb: foto persegi, teks ringkas, tombol favorit. */
export function VillaCard({
  villa,
  query = "",
  priority = false,
  className,
  mode,
}: {
  villa: PublicVilla;
  query?: string;
  priority?: boolean;
  className?: string;
  mode?: "nightly" | "hourly";
}) {
  const price = startingPrice(villa, mode);
  const km = kmToCenter(villa);
  return (
    <Link href={`/villa/${villa.slug}${query}`} className={cn("group block min-w-0", className)}>
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface sm:aspect-[20/19]">
        <Image
          src={photoUrl(villa.cover_path)}
          alt={`Foto ${villa.name}`}
          fill
          priority={priority}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition duration-300 group-hover:scale-105"
          quality={70}
        />
        {villa.owner_verified && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-brand-700 shadow-sm sm:left-3 sm:top-3 sm:text-xs">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Terverifikasi
          </span>
        )}
        <FavoriteButton villaId={villa.id} name={villa.name} className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2" />
      </div>
      <div className="mt-2 space-y-0.5 text-[13px] leading-snug sm:text-sm">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate font-semibold text-ink">{villa.name}</h3>
          {villa.rating_count > 0 && (
            <span className="flex shrink-0 items-center gap-0.5">
              <Star className="h-3.5 w-3.5 fill-ink" aria-hidden />
              {Number(villa.rating_avg).toFixed(1)}
            </span>
          )}
        </div>
        <p className="truncate text-muted">
          {villa.village ? `${villa.village}, ` : ""}
          {areaLabel(villa.area).replace("Kec. ", "")} · {villa.capacity} tamu
        </p>
        {km != null && <p className="truncate text-muted">{formatKm(km)} ke Alun-alun</p>}
        <p>
          <span className="font-semibold text-ink">{rupiah(price.amount)}</span>
          <span className="text-muted"> / {price.unit}</span>
        </p>
      </div>
    </Link>
  );
}

/** Baris geser horizontal (HP & desktop) seperti beranda Airbnb. */
export function VillaRail({ villas, priorityCount = 0 }: { villas: PublicVilla[]; priorityCount?: number }) {
  return (
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:gap-5 sm:scroll-px-6 sm:px-6">
      {villas.map((v, i) => (
        <VillaCard
          key={v.id}
          villa={v}
          priority={i < priorityCount}
          className="w-[44%] shrink-0 snap-start sm:w-[31%] lg:w-[23%]"
        />
      ))}
    </div>
  );
}
