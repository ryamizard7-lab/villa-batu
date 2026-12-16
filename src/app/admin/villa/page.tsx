import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";
import { areaLabel, daysAgo } from "@/lib/format";
import { saveVerification, setVillaStatus } from "../actions";
import { Badge, btn, btnGhost, Flash, input, PageTitle, statusLabel } from "../ui";

export const metadata = { title: "Semua villa" };

const STATUSES = ["submitted", "published", "inactive", "under_review", "rejected"];

export default async function AdminVillas({ searchParams }: PageProps<"/admin/villa">) {
  const { supabase } = await requireAdmin();
  const { pesan, status, q } = await searchParams;
  let query = supabase
    .from("villas")
    .select("id, name, slug, area, status, calendar_confirmed_at, created_at, approved_at, nib_number, nib_verified_at, profiles!villas_owner_id_fkey(full_name, email, bank_account_name)")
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
        <input name="q" defaultValue={typeof q === "string" ? q : ""} placeholder="Cari nama villa" aria-label="Cari nama villa" className={input} />
        <select name="status" defaultValue={typeof status === "string" ? status : ""} className={input}>
          <option value="">Semua status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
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
              const o = v.profiles as unknown as { full_name: string | null; email: string | null; bank_account_name: string | null } | null;
              const shown = v.status === "published" || v.status === "under_review";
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
                      {shown && <Link href={`/villa/${v.slug}`} target="_blank" className="text-brand-700 underline">Lihat</Link>}
                      {v.status === "submitted" && <Link href="/admin/acc" className="text-brand-700 underline">Proses ACC</Link>}
                      {v.approved_at && v.status !== "submitted" && (
                        <form action={setVillaStatus.bind(null, v.id)}>
                          <input type="hidden" name="status" value={shown ? "inactive" : "published"} />
                          <SubmitButton className="rounded-lg border border-line px-3 py-1 text-xs font-semibold">{shown ? "Nonaktifkan" : "Tayangkan lagi"}</SubmitButton>
                        </form>
                      )}
                    </div>
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer font-semibold">Rekening & NIB</summary>
                      <form action={saveVerification.bind(null, v.id)} className="mt-2 flex flex-wrap items-center gap-2">
                        <input type="hidden" name="from" value="villa" />
                        <input name="bank_account_name" defaultValue={o?.bank_account_name ?? ""} placeholder="Nama rekening" aria-label="Nama rekening" className="rounded-lg border border-line px-2 py-1" />
                        <input name="nib_number" defaultValue={v.nib_number ?? ""} placeholder="NIB (opsional)" aria-label="NIB" className="rounded-lg border border-line px-2 py-1" />
                        <label className="flex items-center gap-1"><input type="checkbox" name="nib_ok" defaultChecked={!!v.nib_verified_at} className="h-4 w-4 accent-brand-600" /> NIB cocok</label>
                        <SubmitButton className="rounded-lg border border-line px-3 py-1 font-semibold">Simpan</SubmitButton>
                      </form>
                    </details>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {(villas ?? []).length === 0 && <p className="p-6 text-center text-sm text-muted">Tidak ada villa yang cocok.</p>}
      </div>
    </div>
  );
}
