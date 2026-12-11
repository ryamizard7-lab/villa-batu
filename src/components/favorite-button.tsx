"use client";

import { Heart } from "lucide-react";
import { cn } from "@/lib/format";
import { useViewer } from "./auth-provider";

export function FavoriteButton({ villaId, name, className }: { villaId: string; name: string; className?: string }) {
  const { favorites, toggleFavorite } = useViewer();
  const on = favorites.has(villaId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(villaId);
      }}
      aria-pressed={on}
      aria-label={on ? `Hapus ${name} dari favorit` : `Simpan ${name} ke favorit`}
      className={cn("grid h-9 w-9 place-items-center rounded-full transition active:scale-90", className)}
    >
      <Heart className={cn("h-6 w-6 drop-shadow", on ? "fill-red-500 text-red-500" : "fill-black/30 text-white")} strokeWidth={2} />
    </button>
  );
}
