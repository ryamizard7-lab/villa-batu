import { HeaderTools } from "./header-tools";
import { Logo } from "./logo";
import { AccountMenu } from "./account-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
        <Logo className="shrink-0" collapse />
        <nav className="flex min-w-0 flex-1 items-center justify-end gap-2 text-sm font-semibold sm:gap-4" aria-label="Menu atas">
          <HeaderTools />
          <AccountMenu />
        </nav>
      </div>
    </header>
  );
}
