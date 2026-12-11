import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AttributionCapture } from "@/components/attribution";
import { AuthProvider } from "@/components/auth-provider";
import { MobileNav } from "@/components/mobile-nav";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthProvider>
      <AttributionCapture />
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <div className="pb-16 md:pb-0">
        <SiteFooter />
      </div>
      <MobileNav />
    </AuthProvider>
  );
}
