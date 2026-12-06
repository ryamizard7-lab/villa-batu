import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { areaLabel, daysAgo } from "@/lib/format";
import { setVillaStatus } from "../actions";
import { Badge, btn, btnGhost, Flash, input, PageTitle } from "../ui";

export const metadata = { title: "Semua villa" };

const STATUSES = ["submitted", "published", "inactive", "under_review", "rejected"];

export default async function AdminVillas({ searchParams }: PageProps<"/admin/villa">) {
  const { supabase } = await requireAdmin();
  const { pesan, status, q } = await searchParams;
  let query = supabase
    .from("villas")
    .select("id, name, slug, area, status, calendar_confirmed_at, created_at, profiles!villas_owner_id_fkey(full_name, email)")
    .order("created_at", { ascending: false });
  if (typeof status === "string" && STATUSES.includes(status)) query = query.eq("status", status);
  if (typeof q === "string" && q.trim()) query = query.ilike("name", `%${q.trim()}%`);
  const { data: villas } = await query;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle sub="Termasuk villa yang dibuat admin atas nama owner.">Semua villa</PageTitle>
        <Link href="/admin/villa/baru" className={btn}>+ Buat villa atas nama owner</Link>
      </div>
      <Flash pesan={pesan} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={typeof q === "string" ? q : ""} placeholder="Cari nama villa" className={input} />
        <select name="status" defaultValue={typeof status === "string" ? status : ""} className={input}>
          <option value="">Semua status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className={btnGhost}>Filter</button>
      </form>
      <div className="overflow-x-auto rounded-card border border-line bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line bg-surface text-xs uppercase text-muted">
            <tr><th className="p-3">Villa</th><th className="p-3">Owner</th><th className="p-3">Status</th><th className="p-3">Kalender</th><th className="p-3">Aksi</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(villas ?? []).map((v) => {
              const o = v.profiles as unknown as { full_name: string | null; email: string | null } | null;
              const age = daysAgo(v.calendar_confirmed_at);
              return (
                <tr key={v.id}>
                  <td className="p-3"><b>{v.name}</b><br /><span className="text-muted">{areaLabel(v.area)}</span></td>
                  <td className="p-3">{o?.full_name ?? "—"}<br /><span className="text-muted">{o?.email}</span></td>
                  <td className="p-3"><Badge s={v.status} /></td>
                  <td className="p-3">{age == null ? "belum" : `${age} hari lalu`}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/owner/villa/${v.id}`} className="text-brand-700 underline">Edit</Link>
                      <Link href={`/owner/villa/${v.id}/kalender`} className="text-brand-700 underline">Kalender</Link>
                      <Link href={`/villa/${v.slug}`} className="text-brand-700 underline">Lihat</Link>
                      <form action={setVillaStatus.bind(null, v.id)} className="flex gap-1">
                        <select name="status" defaultValue={v.status} className="rounded-lg border border-line px-2 py-1 text-xs">
                          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <button className="rounded-lg border border-line px-2 py-1 text-xs font-semibold">Ubah</button>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
