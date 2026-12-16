"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Heart, LayoutDashboard, LogOut, Menu, Shield, UserRound } from "lucide-react";
import { useViewer } from "./auth-provider";

export function AccountMenu() {
  const { viewer, ready } = useViewer();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Selama status login dibaca, jangan tampilkan "Masuk" ke orang yang sudah masuk.
  if (!ready) return <span className="h-11 w-20 shrink-0 animate-pulse rounded-full bg-surface" aria-hidden />;
  if (!viewer) {
    return (
      <Link href="/masuk" className="shrink-0 rounded-full border border-line px-4 py-2.5 shadow-sm transition hover:shadow-card">
        Masuk
      </Link>
    );
  }
  const initial = (viewer.name ?? viewer.email ?? "?").trim().charAt(0).toUpperCase();
  const item = "flex items-center gap-3 px-4 py-2.5 hover:bg-surface";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-line py-1.5 pl-3 pr-1.5 shadow-sm transition hover:shadow-card"
        aria-expanded={open}
        aria-label="Menu akun"
      >
        <Menu className="h-4 w-4" />
        <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{initial}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-60 overflow-hidden rounded-2xl border border-line bg-white py-2 text-sm font-medium shadow-float">
          <p className="truncate px-4 pb-2 text-xs text-muted">{viewer.email}</p>
          <Link href="/favorit" className={item} onClick={() => setOpen(false)}><Heart className="h-4 w-4" /> Favorit</Link>
          {viewer.role !== "admin" && (
            <Link href="/owner" className={item} onClick={() => setOpen(false)}>
              <LayoutDashboard className="h-4 w-4" />
              {viewer.role === "user" ? "Villa saya" : "Dashboard owner"}
            </Link>
          )}
          <Link href="/akun" className={item} onClick={() => setOpen(false)}><UserRound className="h-4 w-4" /> Akun saya</Link>
          {viewer.role === "admin" && (
            <Link href="/admin" className={item} onClick={() => setOpen(false)}><Shield className="h-4 w-4" /> Dashboard admin</Link>
          )}
          <form action="/auth/keluar" method="post" className="border-t border-line">
            <button className={`${item} w-full`}><LogOut className="h-4 w-4" /> Keluar</button>
          </form>
        </div>
      )}
    </div>
  );
}
