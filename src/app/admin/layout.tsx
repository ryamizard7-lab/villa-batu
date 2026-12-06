import { DashShell } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: { default: "Panel admin", template: "%s · Admin" }, robots: { index: false } };

const NAV = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/acc", label: "Antrean ACC" },
  { href: "/admin/villa", label: "Semua villa" },
  { href: "/admin/perubahan", label: "Perubahan" },
  { href: "/admin/langganan", label: "Langganan" },
  { href: "/admin/paket", label: "Paket" },
  { href: "/admin/laporan", label: "Laporan" },
  { href: "/admin/kampanye", label: "Kampanye" },
  { href: "/admin/blokir", label: "Blokir" },
  { href: "/owner", label: "Dashboard owner" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { profile } = await requireAdmin();
  return (
    <DashShell nav={NAV} title="Admin" userLabel={profile.full_name ?? profile.email ?? ""}>
      {children}
    </DashShell>
  );
}
