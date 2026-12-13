import { requireAdmin } from "@/lib/auth";

// Awalan ' mencegah isi laporan dijalankan sebagai rumus di Excel.
const cell = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`;
};

export async function GET() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("listing_reports").select("created_at, category, status, description, contact, admin_note, suspicious, villas(name)").order("created_at", { ascending: false }).limit(5000);
  const rows = (data ?? []).map((r) => [r.created_at, (r.villas as unknown as { name: string } | null)?.name, r.category, r.status, r.description, r.contact, r.admin_note, r.suspicious ? "ya" : "tidak"]);
  const csv = [["waktu", "villa", "kategori", "status", "isi", "kontak", "catatan_admin", "mencurigakan"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response("\uFEFF" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="laporan.csv"', "cache-control": "no-store" } });
}
