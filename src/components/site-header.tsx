import Link from "next/link";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/villa" className="hidden rounded-full px-4 py-2.5 hover:bg-surface sm:block">
            Cari villa
          </Link>
          <Link href="/untuk-owner" className="hidden rounded-full px-4 py-2.5 hover:bg-surface md:block">
            Daftarkan villa
          </Link>
          <Link
            href="/masuk"
            className="rounded-full border border-line px-4 py-2.5 shadow-sm transition hover:shadow-card"
          >
            Masuk
          </Link>
        </nav>
      </div>
    </header>
  );
}
