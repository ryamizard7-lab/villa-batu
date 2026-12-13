import { DashShell, type NavItem } from "@/components/dash-shell";
import { requireUser } from "@/lib/auth";

export const metadata = { title: { default: "Dashboard owner", template: "%s · Owner" }, robots: { index: false } };

export default async function OwnerLayout({ children }: LayoutProps<"/owner">) {
  const { supabase, profile } = await requireUser("/owner");
  const { data: mine } = await supabase.from("villas").select("id").eq("owner_id", profile.id);
  const ids = (mine ?? []).map((v) => v.id);
  const { count } = ids.length
    ? await supabase.from("booking_requests").select("id", { count: "exact", head: true }).in("villa_id", ids).eq("status", "new")
    : { count: 0 };
  const nav: NavItem[] = [{ href: "/owner", label: "Ringkasan" }];
  if (ids.length) {
    nav.push({ href: "/owner/permintaan", label: "Permintaan", count: count ?? 0 }, { href: "/owner/ulasan", label: "Ulasan" });
  }
  nav.push({ href: "/akun", label: "Akun" }, { href: "/", label: "Lihat situs" });
  if (profile.role === "admin") nav.push({ href: "/admin", label: "Panel admin" });
  return (
    <DashShell nav={nav} title="Dashboard owner" userLabel={profile.full_name ?? profile.email ?? ""} userId={profile.id}>
      {children}
    </DashShell>
  );
}
