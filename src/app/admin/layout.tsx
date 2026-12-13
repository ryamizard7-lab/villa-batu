import { after } from "next/server";
import { purgeOldIdentityDocs } from "@/lib/purge-docs";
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
  { href: "/admin/ulasan", label: "Ulasan" },
  { href: "/admin/kampanye", label: "Kampanye" },
  { href: "/admin/blokir", label: "Blokir" },
  { href: "/admin/aktivitas", label: "Aktivitas" },
  { href: "/owner", label: "Dashboard owner" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const { supabase, profile } = await requireAdmin();
  const head = { count: "exact", head: true } as const;
  const [acc, changes, reports, flagged] = await Promise.all([
    supabase.from("villas").select("id", head).eq("status", "submitted"),
    supabase.from("villa_pending_changes").select("id", head).eq("status", "pending"),
    supabase.from("listing_reports").select("id", head).eq("status", "new"),
    supabase.from("reviews").select("id", head).eq("status", "flagged"),
  ]);
  const counts: Record<string, number> = { "/admin/acc": acc.count ?? 0, "/admin/perubahan": changes.count ?? 0, "/admin/laporan": reports.count ?? 0, "/admin/ulasan": flagged.count ?? 0 };
  // KTP & selfie dihapus 30 hari setelah ACC; jalan setelah halaman terkirim.
  after(() => purgeOldIdentityDocs(supabase));
  return (
    <DashShell nav={NAV.map((n) => ({ ...n, count: counts[n.href] }))} title="Admin" userId={profile.id} userLabel={profile.full_name ?? profile.email ?? ""}>
      {children}
    </DashShell>
  );
}
