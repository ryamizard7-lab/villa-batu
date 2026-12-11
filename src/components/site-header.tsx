import Link from "next/link";
import { Search } from "lucide-react";
import { Logo } from "./logo";
import { AccountMenu } from "./account-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/villa" aria-label="Cari villa" title="Cari villa" className="hidden h-10 w-10 place-items-center rounded-full hover:bg-surface sm:grid">
            <Search className="h-5 w-5" strokeWidth={2.2} aria-hidden />
          </Link>
          <Link href="/daftar-villa" className="hidden rounded-full px-4 py-2.5 hover:bg-surface md:block">
            Daftarkan villa
          </Link>
          <AccountMenu />
        </nav>
      </div>
    </header>
  );
}
