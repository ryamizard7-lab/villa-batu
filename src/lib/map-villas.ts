import type { PublicVilla } from "./types";
import { areaLabel, photoUrl, rupiah, rupiahShort, startingPrice } from "./format";
import type { MapVilla } from "@/components/home/area-map";

/** Data ringkas villa untuk pin harga di peta (hanya villa yang punya titik lokasi). */
export function toMapVillas(villas: PublicVilla[], query = "", mode?: "nightly" | "hourly"): MapVilla[] {
  return villas
    .filter((v) => v.latitude != null && v.longitude != null)
    .map((v) => {
      const p = startingPrice(v, mode);
      return {
        slug: v.slug,
        name: v.name,
        lat: v.latitude!,
        lng: v.longitude!,
        price: rupiahShort(p.amount),
        priceFull: `${rupiah(p.amount)} / ${p.unit}`,
        photo: photoUrl(v.cover_path),
        meta: `${v.village ? `${v.village}, ` : ""}${areaLabel(v.area).replace("Kec. ", "")} · ${v.capacity} tamu`,
        href: `/villa/${v.slug}${query}`,
      };
    });
}
