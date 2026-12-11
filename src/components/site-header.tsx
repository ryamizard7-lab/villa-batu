import { HeaderSearch } from "./header-search";
import { Logo } from "./logo";
import { AccountMenu } from "./account-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-semibold">
          <HeaderSearch />
          <AccountMenu />
        </nav>
      </div>
    </header>
  );
}
