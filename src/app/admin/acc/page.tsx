import Link from "next/link";
import { Card } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";
import { areaLabel, rupiah } from "@/lib/format";
import { approveVilla, rejectVilla, saveChecklist } from "../actions";
import { btn, btnDanger, btnGhost, fmtTs, Flash, input, PageTitle } from "../ui";

export const metadata = { title: "Antrean ACC" };

const CHECKS = [
  ["ktp_selfie_match", "KTP cocok dengan selfie"],
  ["name_matches_ownership", "Nama KTP = nama di bukti kepemilikan / surat kuasa"],
  ["call_or_visit", "Sudah telepon / video call / kunjungan"],
  ["photos_lens_ok", "Foto dicek Google Lens (bukan curian)"],
  ["maps_match", "Titik Google Maps sesuai"],
  ["bank_name_recorded", "Nama rekening dicatat & sesuai"],
] as const;

export default async function AccPage({ searchParams }: PageProps<"/admin/acc">) {
  const { supabase } = await requireAdmin();
  const { pesan } = await searchParams;
  const [{ data: villas }, { data: packages }] = await Promise.all([
    supabase
      .from("villas")
      .select("id, name, slug, area, village, address, latitude, longitude, rental_mode, price_weekday, price_hourly, capacity, relation, created_at, owner_id, profiles!villas_owner_id_fkey(full_name, email, phone_wa, bank_account_name), villa_contacts(wa_number), villa_photos(count), approval_checklists(*)")
      .eq("status", "submitted")
      .order("created_at"),
    supabase.from("packages").select("id, name, trial_days").eq("is_active", true).order("price_monthly"),
  ]);
  const ids = (villas ?? []).map((v) => v.id);
  const { data: docs } = ids.length
    ? await supabase.from("verification_documents").select("id, villa_id, type, storage_path").in("villa_id", ids).is("deleted_at", null)
    : { data: [] };
  const signed = new Map<string, string>();
  for (const d of docs ?? []) {
    if (!d.storage_path) continue;
    const { data } = await supabase.storage.from("verification-docs").createSignedUrl(d.storage_path, 600);
    if (data) signed.set(d.id, data.signedUrl);
  }

  return (
    <div>
      <PageTitle sub="Villa baru wajib lolos 6 poin checklist sebelum tayang (FR-10).">Antrean ACC</PageTitle>
      <Flash pesan={pesan} />
      {(villas ?? []).length === 0 && <Card><p className="text-sm text-muted">Tidak ada villa yang menunggu ACC.</p></Card>}
      <div className="space-y-5">
        {(villas ?? []).map((v) => {
          const owner = v.profiles as unknown as { full_name: string | null; email: string | null; phone_wa: string | null; bank_account_name: string | null } | null;
          const cl = (Array.isArray(v.approval_checklists) ? v.approval_checklists[0] : v.approval_checklists) as Record<string, boolean> | null;
          const wa = (Array.isArray(v.villa_contacts) ? v.villa_contacts[0] : v.villa_contacts) as { wa_number: string } | null;
          const photoCount = (v.villa_photos as unknown as { count: number }[])[0]?.count ?? 0;
          const done = CHECKS.filter(([k]) => cl?.[k]).length;
          return (
            <Card key={v.id} title={v.name} action={<span className="text-sm text-muted">Diajukan {fmtTs(v.created_at)}</span>}>
              <div className="grid gap-5 lg:grid-cols-2">
                <dl className="grid grid-cols-[8rem_1fr] gap-y-1.5 text-sm">
                  <dt className="text-muted">Owner</dt><dd>{owner?.full_name ?? "—"} · {owner?.email}</dd>
                  <dt className="text-muted">Hubungan</dt><dd>{v.relation === "manager" ? "Pengelola (perlu surat kuasa)" : "Pemilik"}</dd>
                  <dt className="text-muted">WA villa</dt><dd>{wa?.wa_number ?? "—"}</dd>
                  <dt className="text-muted">Nama rekening</dt><dd>{owner?.bank_account_name ?? "—"}</dd>
                  <dt className="text-muted">Lokasi</dt><dd>{areaLabel(v.area)}{v.village ? `, ${v.village}` : ""} · {v.address ?? "alamat belum diisi"}</dd>
                  <dt className="text-muted">Peta</dt>
                  <dd>{v.latitude ? <a className="text-brand-700 underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${v.latitude},${v.longitude}`}>Buka Google Maps</a> : "belum diisi"}</dd>
                  <dt className="text-muted">Harga</dt><dd>{v.rental_mode !== "hourly" && `${rupiah(v.price_weekday)}/malam `}{v.rental_mode !== "nightly" && `${rupiah(v.price_hourly)}/jam`}</dd>
                  <dt className="text-muted">Kapasitas · foto</dt><dd>{v.capacity} orang · {photoCount} foto</dd>
                  <dt className="text-muted">Dokumen</dt>
                  <dd className="flex flex-wrap gap-2">
                    {(docs ?? []).filter((d) => d.villa_id === v.id).map((d) =>
                      signed.get(d.id) ? <a key={d.id} href={signed.get(d.id)} target="_blank" rel="noreferrer" className="text-brand-700 underline">{d.type}</a> : <span key={d.id}>{d.type}</span>,
                    )}
                    {!(docs ?? []).some((d) => d.villa_id === v.id) && <span className="text-muted">Belum ada (onboarding manual)</span>}
                  </dd>
                </dl>
                <form action={saveChecklist.bind(null, v.id)} className="space-y-2 rounded-xl bg-surface p-4">
                  <p className="text-sm font-bold">Checklist verifikasi ({done}/6)</p>
                  {CHECKS.map(([k, label]) => (
                    <label key={k} className="flex items-start gap-2 text-sm">
                      <input type="checkbox" name={k} defaultChecked={!!cl?.[k]} className="mt-0.5 h-5 w-5 accent-brand-600" />
                      {label}
                    </label>
                  ))}
                  <button className={btnGhost}>Simpan checklist</button>
                </form>
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                <Link href={`/owner/villa/${v.id}`} className={btnGhost}>Edit / foto</Link>
                <form action={approveVilla.bind(null, v.id)} className="flex flex-wrap items-end gap-2">
                  <label className="text-sm">
                    Paket trial
                    <select name="package_id" className={`${input} ml-2`}>
                      {(packages ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.trial_days} hari)</option>)}
                    </select>
                  </label>
                  <button className={btn} disabled={done < 6} title={done < 6 ? "Lengkapi checklist dulu" : undefined}>ACC & tayangkan</button>
                </form>
                <form action={rejectVilla.bind(null, v.id)} className="flex flex-1 flex-wrap items-end gap-2">
                  <input name="reason" placeholder="Alasan penolakan (dilihat owner)" className={`${input} min-w-56 flex-1`} />
                  <button className={btnDanger}>Tolak</button>
                </form>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
