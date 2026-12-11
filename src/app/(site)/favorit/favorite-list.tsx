"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { useViewer } from "@/components/auth-provider";
import { VillaCard } from "@/components/villa-card";
import { createClient } from "@/lib/supabase/client";
import type { PublicVilla } from "@/lib/types";

export function FavoriteList() {
  const { viewer, ready, favorites, askLogin } = useViewer();
  const [villas, setVillas] = useState<PublicVilla[] | null>(null);
  const ids = [...favorites].sort().join(",");

  useEffect(() => {
    if (!viewer) return;
    let alive = true;
    createClient()
      .rpc("public_villas")
      .select("*")
      .in("id", ids ? ids.split(",") : ["00000000-0000-0000-0000-000000000000"])
      .then(({ data }) => alive && setVillas((data ?? []) as unknown as PublicVilla[]));
    return () => {
      alive = false;
    };
  }, [viewer, ids]);

  if (!ready || (viewer && villas === null)) {
    return <p className="flex items-center gap-2 text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Memuat…</p>;
  }

  if (!viewer) {
    return (
      <div className="flex flex-col items-center rounded-card bg-surface px-6 py-16 text-center">
        <Heart className="mb-3 h-10 w-10 text-brand-600" />
        <h2 className="text-lg font-bold">Masuk untuk melihat favoritmu</h2>
        <p className="mt-1 max-w-sm text-sm text-muted">Simpan villa yang kamu suka dengan menekan ikon hati, lalu buka lagi kapan saja di sini.</p>
        <button type="button" onClick={() => askLogin("Masuk untuk melihat dan menyimpan villa favorit.")} className="mt-5 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white">
          Masuk
        </button>
      </div>
    );
  }

  const list = (villas ?? []).filter((v) => favorites.has(v.id));
  if (!list.length) {
    return (
      <div className="flex flex-col items-center rounded-card bg-surface px-6 py-16 text-center">
        <Heart className="mb-3 h-10 w-10 text-brand-600" />
        <h2 className="text-lg font-bold">Belum ada favorit</h2>
        <p className="mt-1 max-w-sm text-sm text-muted">Tekan ikon hati di foto villa untuk menyimpannya di sini.</p>
        <Link href="/villa" className="mt-5 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white">Cari villa</Link>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4">
      {list.map((v) => <VillaCard key={v.id} villa={v} />)}
    </div>
  );
}
