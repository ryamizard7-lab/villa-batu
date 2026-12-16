import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { Fragment } from "react";
import { KTP_FIELDS, type KtpData } from "@/lib/ktp";
import { Card } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";
import { areaLabel, rupiah } from "@/lib/format";
import { ConfirmButton } from "@/components/confirm-button";
import { DocumentUpload } from "@/app/owner/villa/[id]/resubmit";
import { approveVilla, blockOwner, rejectVilla, saveChecklist, saveVerification } from "../actions";
import { btn, btnDanger, btnGhost, fmtTs, Flash, input, PageTitle, statusLabel } from "../ui";

export const metadata = { title: "Antrean ACC" };

const CHECKS = [
  ["ktp_selfie_match", "KTP asli & cocok dengan orang yang dihubungi"],
  ["name_matches_ownership", "Nama KTP = nama di bukti kepemilikan / surat kuasa"],
  ["call_or_visit", "Sudah telepon / video call / kunjungan"],
  ["photos_lens_ok", "Foto dicek Google Lens (bukan curian)"],
  ["maps_match", "Titik Google Maps sesuai"],
  ["bank_name_recorded", "Nama rekening dicatat & sesuai"],
] as const;

const DOC: Record<string, string> = {
  ktp: "KTP", selfie_ktp: "Selfie + KTP", ownership: "Bukti kepemilikan", power_of_attorney: "Surat kuasa", verification_photo: "Foto verifikasi", nib: "NIB",
};

export default async function AccPage({ searchParams }: PageProps<"/admin/acc">) {
  const { supabase } = await requireAdmin();
  const { pesan } = await searchParams;
  const [{ data: villas }, { data: packages }] = await Promise.all([
    supabase
      .from("villas")
      .select("id, name, slug, area, village, address, latitude, longitude, rental_mode, price_weekday, price_hourly, capacity, relation, nib_number, nib_verified_at, created_at, owner_id, profiles!villas_owner_id_fkey(full_name, email, phone_wa, nik, ktp_data, bank_account_name, subscriptions(status, package_id)), villa_contacts(wa_number), villa_photos(count), approval_checklists(*)")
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

  const similar = new Map<string, { id: string; name: string; slug: string; status: string; distance_m: number | null }[]>();
  await Promise.all(ids.map(async (id) => similar.set(id, (await supabase.rpc("admin_similar_villas", { p_villa: id })).data ?? [])));

  return (
    <div>
      <PageTitle sub="Villa baru wajib lolos 6 poin checklist sebelum tayang.">Antrean ACC</PageTitle>
      <Flash pesan={pesan} />
      {(villas ?? []).length === 0 && <Card><p className="text-sm text-muted">Tidak ada villa yang menunggu ACC.</p></Card>}
      <div className="space-y-5">
        {(villas ?? []).map((v) => {
          const owner = v.profiles as unknown as { full_name: string | null; email: string | null; phone_wa: string | null; nik: string | null; ktp_data: Partial<KtpData> | null; bank_account_name: string | null; subscriptions: unknown } | null;
          const sub = [owner?.subscriptions].flat()[0] as { status: string; package_id: string } | null | undefined;
          const dup = similar.get(v.id) ?? [];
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
                  <dt className="text-muted">NIK</dt><dd>{owner?.nik ?? "—"}</dd>
                  {owner?.ktp_data && (
                    <>
                      <dt className="text-muted">Data KTP</dt>
                      <dd>
                        <details>
                          <summary className="cursor-pointer text-brand-700 underline">{owner.ktp_data.nama || "Lihat"} · cocokkan dengan foto KTP</summary>
                          <dl className="mt-1 grid grid-cols-[8rem_1fr] gap-y-0.5 text-xs">
                            {KTP_FIELDS.filter((f) => f.key !== "nik" && owner.ktp_data?.[f.key]).map((f) => (
                              <Fragment key={f.key}><dt className="text-muted">{f.label}</dt><dd>{owner.ktp_data?.[f.key]}</dd></Fragment>
                            ))}
                          </dl>
                        </details>
                      </dd>
                    </>
                  )}
                  <dt className="text-muted">Lokasi</dt><dd>{areaLabel(v.area)}{v.village ? `, ${v.village}` : ""} · {v.address ?? "alamat belum diisi"}</dd>
                  <dt className="text-muted">Peta</dt>
                  <dd>{v.latitude ? <a className="text-brand-700 underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${v.latitude},${v.longitude}`}>Buka Google Maps</a> : "belum diisi"}</dd>
                  <dt className="text-muted">Harga</dt><dd>{v.rental_mode !== "hourly" && `${rupiah(v.price_weekday)}/malam `}{v.rental_mode !== "nightly" && `${rupiah(v.price_hourly)}/jam`}</dd>
                  <dt className="text-muted">Kapasitas · foto</dt><dd>{v.capacity} orang · {photoCount} foto</dd>
                  <dt className="text-muted">Dokumen</dt>
                  <dd className="flex flex-wrap gap-2">
                    {(docs ?? []).filter((d) => d.villa_id === v.id).map((d) =>
                      signed.get(d.id) ? <a key={d.id} href={signed.get(d.id)} target="_blank" rel="noreferrer" className="text-brand-700 underline">{DOC[d.type] ?? d.type}</a> : <span key={d.id}>{DOC[d.type] ?? d.type} (berkas hilang)</span>,
                    )}
                    {!(docs ?? []).some((d) => d.villa_id === v.id) && <span className="text-muted">Belum ada (onboarding manual)</span>}
                  </dd>
                  <dt className="col-span-2 mt-1 text-muted">Unggah atau ganti dokumen</dt>
                  <dd className="col-span-2"><DocumentUpload villaId={v.id} userId={v.owner_id} relation={v.relation ?? "owner"} /></dd>
                </dl>
                <form action={saveChecklist.bind(null, v.id)} className="space-y-2 rounded-xl bg-surface p-4">
                  <p className="text-sm font-bold">Checklist verifikasi ({done}/6)</p>
                  {CHECKS.map(([k, label]) => (
                    <label key={k} className="flex items-start gap-2 text-sm">
                      <input type="checkbox" name={k} defaultChecked={!!cl?.[k]} className="mt-0.5 h-5 w-5 accent-brand-600" />
                      {label}
                    </label>
                  ))}
                  <SubmitButton className={btnGhost}>Simpan checklist</SubmitButton>
                </form>
              </div>
              <form action={saveVerification.bind(null, v.id)} className="mt-4 flex flex-wrap items-end gap-3 rounded-xl bg-surface p-4 text-sm">
                <label className="font-semibold">Nama rekening (tampil ke tamu)<input name="bank_account_name" defaultValue={owner?.bank_account_name ?? ""} maxLength={80} className={`${input} mt-1 block bg-white font-normal`} /></label>
                <label className="font-semibold">NIB (opsional)<input name="nib_number" defaultValue={v.nib_number ?? ""} maxLength={40} className={`${input} mt-1 block bg-white font-normal`} /></label>
                <label className="flex items-center gap-2 py-2"><input type="checkbox" name="nib_ok" defaultChecked={!!v.nib_verified_at} className="h-5 w-5 accent-brand-600" /> NIB sudah dicek di OSS</label>
                <SubmitButton className={btnGhost}>Simpan data</SubmitButton>
              </form>
              {dup.length > 0 && (
                <div className="mt-4 rounded-xl bg-accent-50 p-4 text-sm text-accent-700">
                  <b>Kemungkinan duplikat:</b>
                  <ul className="mt-1 list-disc pl-5">
                    {dup.map((x) => <li key={x.id}><Link href={`/owner/villa/${x.id}`} className="underline">{x.name}</Link> · {statusLabel(x.status)}{x.distance_m != null && ` · ${x.distance_m.toLocaleString("id-ID")} m`}</li>)}
                  </ul>
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                <Link href={`/owner/villa/${v.id}`} className={btnGhost}>Edit / foto</Link>
                <form action={approveVilla.bind(null, v.id)} className="flex flex-wrap items-end gap-2">
                  {dup.length > 0 && <label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" name="distinct" className="h-5 w-5 accent-brand-600" /> Villa berbeda, sudah dicek</label>}
                  {(!sub || sub.status === "pending") && <label className="text-sm">
                    Paket trial
                    <select name="package_id" defaultValue={sub?.package_id} className={`${input} ml-2`}>
                      {(packages ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.trial_days} hari)</option>)}
                    </select>
                  </label>}
                  <SubmitButton className={btn} disabled={done < 6}>ACC & tayangkan</SubmitButton>
                  {done < 6 && <span className="py-2 text-sm text-muted">Centang dan simpan {6 - done} poin checklist lagi untuk bisa ACC.</span>}
                </form>
                <form action={rejectVilla.bind(null, v.id)} className="flex flex-1 flex-wrap items-end gap-2">
                  <input name="reason" required placeholder="Alasan penolakan (dilihat owner)" aria-label="Alasan penolakan" className={`${input} min-w-56 flex-1`} />
                  <ConfirmButton className={btnDanger} message={`Tolak pengajuan ${v.name}? Owner melihat alasannya dan bisa mengajukan ulang.`}>Tolak</ConfirmButton>
                </form>
                <form action={blockOwner.bind(null, v.id, "acc")}>
                  <ConfirmButton className={btnDanger} message={`Blokir ${owner?.full_name ?? "owner"}? NIK, email, dan nomor WA-nya tidak bisa dipakai mengajukan villa lagi, dan semua villanya diturunkan.`}>Blokir owner</ConfirmButton>
                </form>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
