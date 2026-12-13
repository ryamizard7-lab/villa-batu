"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Search, UserRound } from "lucide-react";
import { cn } from "@/lib/format";
import { useViewer } from "./auth-provider";

/** Menu bawah di HP ala aplikasi: Telusuri, Favorit, Masuk/Profil. */
export function MobileNav() {
  const path = usePathname();
  const { viewer } = useViewer();
  // Halaman detail villa punya bar booking sendiri; formulir panjang tidak perlu menu yang menggoda keluar.
  if (/^\/(villa\/[^/]+|daftar-villa|ulasan\/)/.test(path)) return null;
  const items = [
    { href: "/villa", label: "Telusuri", icon: Search, active: path === "/" || path.startsWith("/villa") },
    { href: "/favorit", label: "Favorit", icon: Heart, active: path.startsWith("/favorit") },
    viewer
      ? { href: "/akun", label: "Akun", icon: UserRound, active: path.startsWith("/akun") }
      : { href: "/masuk", label: "Masuk", icon: UserRound, active: path.startsWith("/masuk") },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Menu utama">
      <ul className="grid grid-cols-3">
        {items.map((it) => (
          <li key={it.label}>
            <Link href={it.href} aria-current={it.active ? "page" : undefined} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold", it.active ? "text-brand-700" : "text-muted")}>
              <it.icon className="h-6 w-6" strokeWidth={it.active ? 2.4 : 1.8} />
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
