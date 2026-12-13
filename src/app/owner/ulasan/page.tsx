import { Star } from "lucide-react";
import { Card } from "@/components/dash-shell";
import { requireUser } from "@/lib/auth";
import { formatDateID } from "@/lib/format";
import { InviteForm, ReplyForm, ShareInvite } from "./review-tools";

export const metadata = { title: "Ulasan" };

export default async function UlasanPage() {
  const { supabase, profile } = await requireUser("/owner/ulasan");
  const { data: villas } = await supabase.from("villas").select("id, name, status").eq("owner_id", profile.id).order("created_at");
  const names = new Map((villas ?? []).map((v) => [v.id, v.name]));
  const { data } = names.size
    ? await supabase
        .from("reviews")
        .select("id, villa_id, token, token_expires_at, stay_date, guest_label, display_name, rating, body, owner_reply, status, submitted_at")
        .in("villa_id", [...names.keys()])
        .order("created_at", { ascending: false })
        .limit(200)
    : { data: [] };
  const rows = data ?? [];
  const now = new Date().toISOString();
  const waiting = rows.filter((r) => !r.submitted_at && r.token_expires_at > now);
  // Ulasan yang masih dicek admin tidak ditampilkan dulu (FR-18).
  const shown = rows.filter((r) => r.submitted_at && r.status === "published");
  const live = (villas ?? []).filter((v) => !["submitted", "rejected"].includes(v.status));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Ulasan tamu</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">Hanya tamu yang kamu beri link yang bisa mengulas. Satu link untuk satu ulasan, berlaku 30 hari.</p>
      </div>
      <Card title="Minta ulasan">
        {live.length ? <InviteForm villas={live.map((v) => ({ id: v.id, name: v.name }))} /> : <p className="text-sm text-muted">Bisa dipakai setelah villamu tayang.</p>}
      </Card>
      {waiting.length > 0 && (
        <Card title={`Menunggu diisi (${waiting.length})`}>
          <ul className="divide-y divide-line">
            {waiting.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0">
                <span>
                  <b>{r.guest_label}</b> · {names.get(r.villa_id)} · menginap {formatDateID(r.stay_date)}
                  <span className="block text-xs text-muted">Berlaku sampai {formatDateID(r.token_expires_at.slice(0, 10))}</span>
                </span>
                <ShareInvite token={r.token} villa={names.get(r.villa_id) ?? ""} guest={r.guest_label ?? ""} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title={`Ulasan tayang (${shown.length})`}>
        {shown.length === 0 && <p className="text-sm text-muted">Belum ada ulasan.</p>}
        <ul className="divide-y divide-line">
          {shown.map((r) => (
            <li key={r.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="flex items-center gap-1 font-bold"><Star className="h-4 w-4 fill-ink" /> {r.rating}</span>
                <b>{r.display_name}</b> <span className="text-muted">{names.get(r.villa_id)} · menginap {formatDateID(r.stay_date)}</span>
              </p>
              {r.body && <p className="whitespace-pre-line text-sm">{r.body}</p>}
              {r.owner_reply ? <p className="rounded-xl bg-surface p-3 text-sm"><b>Balasanmu:</b> {r.owner_reply}</p> : <ReplyForm id={r.id} />}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
