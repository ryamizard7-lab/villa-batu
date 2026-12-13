"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Map as MapIcon } from "lucide-react";
import { cn } from "@/lib/format";
import { HeaderSearch } from "./header-search";

/** Halaman akun, formulir, dan khusus owner: orang sedang mengurus hal lain, bukan mencari villa. */
const NO_SEARCH = /^\/(akun|daftar-villa|ulasan|untuk-owner)(\/|$)/;

/** Pencarian & tombol peta di header. Halaman /villa sudah punya kolom pencarian dan peta sendiri. */
export function HeaderTools() {
  const path = usePathname();
  if (NO_SEARCH.test(path) || path === "/villa") return null;
  return (
    <>
      {/* Di beranda versi HP sudah ada kolom pencarian besar tepat di bawah header. */}
      <div className={cn("min-w-0 flex-1", path === "/" ? "hidden sm:flex" : "flex")}>
        <HeaderSearch />
      </div>
      <Link
        href="/villa"
        className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#dfe5e1] px-2.5 text-brand-800 transition hover:border-brand-500 hover:bg-brand-50 sm:h-11 sm:px-4"
        title="Jelajahi villa di peta"
      >
        <MapIcon className="h-5 w-5" aria-hidden />
        <span className="hidden whitespace-nowrap lg:inline">Jelajahi peta</span>
        <span className="sr-only lg:hidden">Jelajahi peta</span>
      </Link>
    </>
  );
}
