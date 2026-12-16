import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";
import { ConfirmButton } from "@/components/confirm-button";
import { blockOwner, takeDownVilla, updateReport } from "../actions";
import { Badge, btnDanger, btnGhost, fmtTs, Flash, input, PageTitle } from "../ui";

export const metadata = { title: "Laporan" };

const CAT: Record<string, string> = {
  listing: "Listing palsu",
  fraud: "Penipuan",
  mismatch: "Tidak sesuai",
  dp_dispute: "Sengketa DP",
  other: "Lainnya",
};

export default async function Reports({ searchParams }: PageProps<"/admin/laporan">) {
  const { supabase } = await requireAdmin();
  const { pesan, status } = await searchParams;
  let q = supabase
    .from("listing_reports")
    .select("id, category, description, contact, evidence_paths, suspicious, status, admin_note, created_at, villa_id, villas(name, slug, status)")
    .order("created_at", { ascending: false })
    .limit(100);
  q = typeof status === "string" && status ? q.eq("status", status) : q.neq("status", "done");
  const { data } = await q;
  // Bukti disimpan di folder dengan id laporan.
  const evidence = new Map<string, string[]>();
  await Promise.all((data ?? []).map(async (r) => {
    const { data: files } = await supabase.storage.from("report-evidence").list(r.id, { limit: 5 });
    if (!files?.length) return;
    const { data: urls } = await supabase.storage.from("report-evidence").createSignedUrls(files.map((f) => `${r.id}/${f.name}`), 600);
    evidence.set(r.id, (urls ?? []).map((u) => u.signedUrl).filter(Boolean) as string[]);
  }));

  return (
    <div>
      <PageTitle sub="Laporan dari turis. Tanda ⚠ = pola mencurigakan, misalnya banyak laporan dari perangkat yang sama.">Laporan</PageTitle>
      <Flash pesan={pesan} />
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="status" defaultValue={typeof status === "string" ? status : ""} className={input}>
          <option value="">Belum selesai</option>
          <option value="new">Baru</option>
          <option value="in_progress">Diproses</option>
          <option value="done">Selesai</option>
        </select>
        <button className={btnGhost}>Filter</button>
        <a href="/admin/laporan/csv" className={`${btnGhost} inline-flex items-center`}>Unduh CSV</a>
      </form>
      {(data ?? []).length === 0 && <Card><p className="text-sm text-muted">Tidak ada laporan.</p></Card>}
      <div className="space-y-4">
        {(data ?? []).map((r) => {
          const v = r.villas as unknown as { name: string; slug: string; status: string } | null;
          return (
            <Card
              key={r.id}
              title={`${r.suspicious ? "⚠ " : ""}${CAT[r.category] ?? r.category}`}
              action={<span className="flex items-center gap-2 text-sm text-muted"><Badge s={r.status} /> {fmtTs(r.created_at)}</span>}
            >
              <p className="text-sm">
                Villa: {v ? <Link className="text-brand-700 underline" href={["published", "under_review"].includes(v.status) ? `/villa/${v.slug}` : `/owner/villa/${r.villa_id}`}>{v.name}</Link> : "tidak disebutkan"} {v && <Badge s={v.status} />}
              </p>
              <p className="mt-2 whitespace-pre-line text-sm">{r.description}</p>
              <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
                <span>Kontak pelapor: {r.contact ?? "—"}</span>
                {evidence.get(r.id)?.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-brand-700 underline">Bukti {i + 1}</a>) ?? <span>Tanpa bukti gambar</span>}
              </p>
              <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                <form action={updateReport.bind(null, r.id)} className="flex flex-1 flex-wrap items-end gap-2">
                  <select name="status" defaultValue={r.status} className={input}>
                    <option value="new">Baru</option><option value="in_progress">Diproses</option><option value="done">Selesai</option>
                  </select>
                  <input name="admin_note" defaultValue={r.admin_note ?? ""} placeholder="Catatan admin" aria-label="Catatan admin" className={`${input} min-w-48 flex-1`} />
                  <SubmitButton className={btnGhost}>Simpan</SubmitButton>
                </form>
                {r.villa_id && v?.status !== "rejected" && (
                  <form action={takeDownVilla.bind(null, r.villa_id)} className="flex gap-2">
                    <input name="reason" placeholder="Alasan diturunkan" aria-label="Alasan diturunkan" className={input} />
                    <ConfirmButton className={btnDanger} message="Turunkan villa ini dari halaman publik? Owner bisa memperbaiki lalu mengajukan ulang.">Turunkan villa</ConfirmButton>
                  </form>
                )}
                {r.villa_id && (
                  <form action={blockOwner.bind(null, r.villa_id, "laporan")}>
                    <ConfirmButton className={btnDanger} message="Blokir owner villa ini? Semua villanya diturunkan dan ia tidak bisa mengajukan lagi.">Blokir owner</ConfirmButton>
                  </form>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
