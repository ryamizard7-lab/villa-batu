import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Star, Users } from "lucide-react";
import type { PublicVilla } from "@/lib/types";
import { areaLabel, photoUrl, rupiah, startingPrice } from "@/lib/format";

export function VillaCard({ villa, query = "", priority = false }: { villa: PublicVilla; query?: string; priority?: boolean }) {
  const price = startingPrice(villa);
  return (
    <Link href={`/villa/${villa.slug}${query}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-surface">
        <Image
          src={photoUrl(villa.cover_path)}
          alt={`Foto ${villa.name}`}
          fill
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition duration-300 group-hover:scale-105"
          quality={70}
        />
        {villa.owner_verified && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-brand-700 shadow-sm">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Owner Terverifikasi
          </span>
        )}
      </div>
      <div className="mt-3 space-y-0.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold leading-snug text-ink">{villa.name}</h3>
          {villa.rating_count > 0 && (
            <span className="flex shrink-0 items-center gap-1 text-sm">
              <Star className="h-4 w-4 fill-ink" aria-hidden />
              {Number(villa.rating_avg).toFixed(1)}
            </span>
          )}
        </div>
        <p className="text-sm text-muted">
          {villa.village ? `${villa.village}, ` : ""}
          {areaLabel(villa.area)}
        </p>
        <p className="flex items-center gap-1 text-sm text-muted">
          <Users className="h-4 w-4" aria-hidden /> Maks. {villa.capacity} orang · {villa.bedrooms} kamar
        </p>
        <p className="pt-1 text-sm">
          <span className="text-muted">mulai </span>
          <span className="font-bold text-ink">{rupiah(price.amount)}</span>
          <span className="text-muted"> / {price.unit}</span>
        </p>
      </div>
    </Link>
  );
}
