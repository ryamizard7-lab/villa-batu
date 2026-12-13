"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";
import type { NavItem } from "./dash-shell";

export function DashNav({ nav }: { nav: NavItem[] }) {
  const path = usePathname();
  // Menu paling spesifik yang cocok dengan alamat sekarang.
  const active = nav
    .filter((n) => path === n.href || (path.startsWith(n.href + "/") && n.href !== "/owner" && n.href !== "/admin"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? (path.startsWith("/owner/villa/") ? "/owner" : undefined);
  const bar = useRef<HTMLElement>(null);
  // Di HP menunya digeser ke samping: pastikan tab yang sedang dibuka terlihat.
  useEffect(() => {
    const tab = bar.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (tab && bar.current) bar.current.scrollLeft = tab.offsetLeft - bar.current.offsetLeft - (bar.current.clientWidth - tab.clientWidth) / 2;
  }, [active]);
  return (
    <nav ref={bar} className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 text-sm font-semibold sm:px-6" aria-label="Menu dashboard">
      {nav.map((n) => (
        <Link key={n.href} href={n.href} aria-current={active === n.href ? "page" : undefined} className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2", active === n.href ? "bg-brand-600 text-white" : "hover:bg-surface")}>
          {n.label}
          {!!n.count && <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-5 text-white">{n.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
