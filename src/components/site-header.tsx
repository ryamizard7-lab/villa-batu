import Link from "next/link";
import { Map as MapIcon } from "lucide-react";
import { HeaderSearch } from "./header-search";
import { Logo } from "./logo";
import { AccountMenu } from "./account-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
        <Logo className="shrink-0" collapse />
        <nav className="flex min-w-0 flex-1 items-center justify-end gap-2 text-sm font-semibold sm:gap-4">
          <HeaderSearch />
          <Link
            href="/villa"
            className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#dfe5e1] px-2.5 text-brand-800 transition hover:border-brand-500 hover:bg-brand-50 sm:h-11 sm:px-4"
            title="Jelajahi villa di peta"
          >
            <MapIcon className="h-5 w-5" aria-hidden />
            <span className="hidden whitespace-nowrap lg:inline">Jelajahi peta</span>
            <span className="sr-only lg:hidden">Jelajahi peta</span>
          </Link>
          <AccountMenu />
        </nav>
      </div>
    </header>
  );
}
