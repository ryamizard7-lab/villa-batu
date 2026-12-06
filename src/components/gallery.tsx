"use client";

import Image from "next/image";
import { useState } from "react";
import { Grid3X3, X } from "lucide-react";
import { photoUrl } from "@/lib/format";
import type { VillaPhoto } from "@/lib/types";

/** Grid 5 foto ala Airbnb di desktop, geser horizontal di HP, plus tampilan semua foto. */
export function Gallery({ photos, name }: { photos: VillaPhoto[]; name: string }) {
  const [all, setAll] = useState(false);
  if (!photos.length) {
    return <div className="aspect-[16/9] rounded-card bg-surface" />;
  }
  const main = photos[0];
  const side = photos.slice(1, 5);

  return (
    <>
      {/* HP: geser */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 sm:hidden">
        {photos.map((p, i) => (
          <div key={p.id} className="relative aspect-[4/3] w-[88%] shrink-0 snap-center overflow-hidden rounded-card">
            <Image src={photoUrl(p.storage_path)} alt={p.alt_text ?? `${name} foto ${i + 1}`} fill priority={i === 0} sizes="90vw" className="object-cover" quality={70} />
          </div>
        ))}
      </div>

      {/* Desktop: grid */}
      <div className="relative hidden h-[440px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl sm:grid">
        <div className="relative col-span-2 row-span-2">
          <Image src={photoUrl(main.storage_path)} alt={main.alt_text ?? name} fill priority sizes="50vw" className="object-cover" quality={80} />
        </div>
        {side.map((p, i) => (
          <div key={p.id} className="relative">
            <Image src={photoUrl(p.storage_path)} alt={p.alt_text ?? `${name} foto ${i + 2}`} fill sizes="25vw" className="object-cover" quality={70} />
          </div>
        ))}
        <button
          type="button"
          onClick={() => setAll(true)}
          className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-xl border border-ink bg-white px-4 py-2 text-sm font-semibold"
        >
          <Grid3X3 className="h-4 w-4" /> Lihat semua foto
        </button>
      </div>

      {all && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-white" role="dialog" aria-label="Semua foto">
          <div className="sticky top-0 flex items-center justify-between border-b border-line bg-white px-4 py-3">
            <p className="font-bold">{name}</p>
            <button type="button" onClick={() => setAll(false)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-surface" aria-label="Tutup">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mx-auto grid max-w-3xl gap-3 p-4">
            {photos.map((p, i) => (
              <div key={p.id} className="relative aspect-[3/2] overflow-hidden rounded-xl">
                <Image src={photoUrl(p.storage_path)} alt={p.alt_text ?? `${name} foto ${i + 1}`} fill sizes="768px" className="object-cover" quality={80} />
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
