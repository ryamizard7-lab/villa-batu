import { requireAdmin } from "@/lib/auth";
import { PageTitle, statusLabel } from "../ui";

export const metadata = { title: "Aktivitas" };

/** {"status":"published"} menjadi "status: Tayang". */
function detail(v: unknown) {
  if (!v || typeof v !== "object") return v == null ? "" : String(v);
  return Object.entries(v)
    .map(([k, x]) => `${k.replaceAll("_", " ")}: ${k === "status" ? statusLabel(String(x)) : x === true ? "ya" : x === false ? "tidak" : x === null ? "kosong" : typeof x === "object" ? JSON.stringify(x) : x}`)
    .join(" · ");
}

export default async function Activity() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("admin_activity_log").select("id, admin_id, action, target_table, target_id, new_value, created_at").order("created_at", { ascending: false }).limit(200);
  const ids = [...new Set((data ?? []).map((d) => d.admin_id).filter(Boolean))];
  const { data: who } = ids.length ? await supabase.from("profiles").select("id, full_name, email").in("id", ids) : { data: [] };
  const name = new Map((who ?? []).map((w) => [w.id, w.full_name ?? w.email]));
  return (
    <div>
      <PageTitle sub="200 tindakan admin terakhir.">Aktivitas</PageTitle>
      <div className="overflow-x-auto rounded-card border border-line bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line bg-surface text-xs uppercase text-muted"><tr><th className="p-3">Waktu (WIB)</th><th className="p-3">Admin</th><th className="p-3">Tindakan</th><th className="p-3">Rincian</th></tr></thead>
          <tbody className="divide-y divide-line">
            {(data ?? []).map((d) => (
              <tr key={d.id} className="align-top">
                <td className="whitespace-nowrap p-3">{new Date(d.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}</td>
                <td className="p-3">{name.get(d.admin_id) ?? "—"}</td>
                <td className="p-3 font-semibold">{d.action.replaceAll("_", " ")}</td>
                <td className="max-w-md break-words p-3 text-xs text-muted">{detail(d.new_value) || d.target_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {(data ?? []).length === 0 && <p className="p-6 text-center text-sm text-muted">Belum ada tindakan yang tercatat.</p>}
      </div>
    </div>
  );
}
