import Link from "next/link";
import { Card, Stat } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";
import { addDays, todayWIB } from "@/lib/format";
import { fmtTs, PageTitle, statusLabel } from "./ui";

export default async function AdminHome() {
  const { supabase } = await requireAdmin();
  const soon = addDays(todayWIB(), 4);
  const [acc, changes, reports, live, ending] = await Promise.all([
    supabase.from("villas").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase.from("villa_pending_changes").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("listing_reports").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("villas").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase
      .from("subscriptions")
      .select("id, status, ends_at, profiles(full_name, email, phone_wa)")
      .in("status", ["trial", "active"])
      .lte("ends_at", soon)
      .order("ends_at"),
  ]);
  type Row = { id: string; status: string; ends_at: string; profiles: { full_name: string | null; email: string | null; phone_wa: string | null } | null };
  const rows = (ending.data ?? []) as unknown as Row[];

  return (
    <div className="space-y-6">
      <PageTitle sub="Hal yang perlu ditangani hari ini.">Ringkasan admin</PageTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href="/admin/acc"><Stat label="Menunggu ACC" value={acc.count ?? 0} /></Link>
        <Link href="/admin/perubahan"><Stat label="Perubahan menunggu" value={changes.count ?? 0} /></Link>
        <Link href="/admin/laporan"><Stat label="Laporan baru" value={reports.count ?? 0} /></Link>
        <Link href="/admin/villa"><Stat label="Villa tayang" value={live.count ?? 0} /></Link>
      </div>
      <Card title="Langganan habis ≤ 3 hari">
        {rows.length === 0 ? (
          <p className="text-sm text-muted">Tidak ada.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <b>{r.profiles?.full_name ?? r.profiles?.email}</b> · {statusLabel(r.status)} · habis {fmtTs(r.ends_at)}
                </span>
                <Link href="/admin/langganan" className="text-brand-700 underline">Kelola</Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
