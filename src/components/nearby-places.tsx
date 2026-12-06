import { Church, Fuel, HeartPulse, Landmark, ShoppingBasket, Utensils } from "lucide-react";
import { formatDistance, NEARBY_CATEGORIES } from "@/lib/nearby-labels";
import type { NearbyRow } from "@/lib/villas";

const ICON = { harian: ShoppingBasket, makan: Utensils, ibadah: Church, kesehatan: HeartPulse, transportasi: Fuel, wisata: Landmark };

export function NearbyPlaces({ places }: { places: NearbyRow[] }) {
  const groups = NEARBY_CATEGORIES.map((c) => ({ ...c, items: places.filter((p) => p.category === c.value).slice(0, 6) })).filter((g) => g.items.length);
  if (!groups.length) return null;
  return (
    <div>
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {groups.map((g) => {
          const Icon = ICON[g.value];
          return (
            <div key={g.value}>
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <Icon className="h-5 w-5 text-brand-600" /> {g.label}
              </h3>
              <ul className="space-y-1.5 text-sm">
                {g.items.map((p) => (
                  <li key={p.id} className="flex justify-between gap-4">
                    <span className="text-ink/90">{p.name}</span>
                    <span className="shrink-0 tabular-nums text-muted">{formatDistance(p.distance_m)}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted">Jarak garis lurus dari titik villa, perkiraan. Data sebagian dari © OpenStreetMap contributors.</p>
    </div>
  );
}
