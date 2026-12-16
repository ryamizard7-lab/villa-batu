import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { Card } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";
import { moderateReview } from "../actions";
import { Badge, btn, btnDanger, fmtTs, Flash, PageTitle } from "../ui";

export const metadata = { title: "Ulasan" };

const FILTERS = [["flagged", "Perlu dicek"], ["published", "Tayang"], ["hidden", "Disembunyikan"]] as const;
type Row = { id: string; villa: string; slug: string; display_name: string; guest_label: string; rating: number; body: string | null; status: string; reason: string | null; submitted_at: string };

export default async function AdminReviews({ searchParams }: PageProps<"/admin/ulasan">) {
  const { supabase } = await requireAdmin();
  const { pesan, status } = await searchParams;
  const cur = FILTERS.find(([v]) => v === status)?.[0] ?? "flagged";
  const { data } = await supabase.rpc("admin_reviews", { p_status: cur });
  const rows = (data ?? []) as Row[];
  return (
    <div>
      <PageTitle sub="Ulasan dari perangkat owner atau perangkat yang sama berulang kali ditahan dulu sampai kamu putuskan.">Ulasan</PageTitle>
      <Flash pesan={pesan} />
      <div className="mb-4 flex gap-2 text-sm font-semibold">
        {FILTERS.map(([v, l]) => <Link key={v} href={`/admin/ulasan?status=${v}`} className={`rounded-full border px-4 py-2 ${cur === v ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white"}`}>{l}</Link>)}
      </div>
      {rows.length === 0 && <Card><p className="text-sm text-muted">Tidak ada ulasan.</p></Card>}
      <div className="space-y-4">
        {rows.map((r) => (
          <Card key={r.id} title={`${r.villa} · ${r.rating} bintang`} action={<span className="flex items-center gap-2 text-sm text-muted"><Badge s={r.status} /> {fmtTs(r.submitted_at)}</span>}>
            <p className="text-sm"><b>{r.display_name}</b> <span className="text-muted">(diundang sebagai {r.guest_label})</span></p>
            {r.body && <p className="mt-1 whitespace-pre-line text-sm">{r.body}</p>}
            {r.reason && <p className="mt-2 text-sm text-accent-700">Alasan ditahan: {r.reason}</p>}
            <div className="mt-4 flex gap-2">
              {r.status !== "published" && <form action={moderateReview.bind(null, r.id, true)}><SubmitButton className={btn}>Tayangkan</SubmitButton></form>}
              {r.status !== "hidden" && <form action={moderateReview.bind(null, r.id, false)}><SubmitButton className={btnDanger}>Sembunyikan</SubmitButton></form>}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
