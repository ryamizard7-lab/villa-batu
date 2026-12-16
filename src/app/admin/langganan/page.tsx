import { requireAdmin } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { rupiah } from "@/lib/format";
import { siteConfig } from "@/config/site";
import { ConfirmButton } from "@/components/confirm-button";
import { updateSubscription } from "../actions";
import { Badge, btnGhost, fmtTs, Flash, input, PageTitle, statusLabel } from "../ui";

export const metadata = { title: "Langganan" };

const STATUSES = ["pending", "trial", "active", "expired"];

export default async function Subs({ searchParams }: PageProps<"/admin/langganan">) {
  const { supabase } = await requireAdmin();
  const { pesan, status } = await searchParams;
  let q = supabase
    .from("subscriptions")
    .select("id, status, starts_at, ends_at, transfer_note, package_id, packages(name, price_monthly), profiles(full_name, email, phone_wa)")
    .order("ends_at", { ascending: true, nullsFirst: false });
  if (typeof status === "string" && STATUSES.includes(status)) q = q.eq("status", status);
  if (status === "soon") q = q.in("status", ["trial", "active"]).lte("ends_at", new Date(new Date().getTime() + 3 * 86_400_000).toISOString());
  const [{ data }, { data: packages }] = await Promise.all([q, supabase.from("packages").select("id, name").order("price_monthly")]);

  return (
    <div>
      <PageTitle sub="Konfirmasi transfer manual: pilih jumlah bulan lalu Perpanjang. Villa owner otomatis hilang dari publik saat langganan habis.">Langganan</PageTitle>
      <Flash pesan={pesan} />
      <form className="mb-4 flex gap-2">
        <select name="status" defaultValue={typeof status === "string" ? status : ""} className={input}>
          <option value="">Semua status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          <option value="soon">Habis ≤ 3 hari</option>
        </select>
        <button className={btnGhost}>Filter</button>
      </form>
      <div className="overflow-x-auto rounded-card border border-line bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-line bg-surface text-xs uppercase text-muted">
            <tr><th className="p-3">Owner</th><th className="p-3">Paket</th><th className="p-3">Status</th><th className="p-3">Berakhir</th><th className="p-3">Konfirmasi bayar</th><th className="p-3">Lainnya</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(data ?? []).map((s) => {
              const o = s.profiles as unknown as { full_name: string | null; email: string | null; phone_wa: string | null } | null;
              const p = s.packages as unknown as { name: string; price_monthly: number } | null;
              return (
                <tr key={s.id} className="align-top">
                  <td className="p-3">
                    <b>{o?.full_name ?? "—"}</b><br /><span className="text-muted">{o?.email}</span>
                    {o?.phone_wa && <><br /><a className="text-brand-700 underline" href={`https://wa.me/${o.phone_wa.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WA owner</a></>}
                  </td>
                  <td className="p-3">{p?.name}<br /><span className="text-muted">{rupiah(p?.price_monthly)}/bln</span></td>
                  <td className="p-3"><Badge s={s.status} /></td>
                  <td className="p-3">{fmtTs(s.ends_at)}{s.transfer_note && <><br /><span className="text-xs text-muted">{s.transfer_note}</span></>}</td>
                  <td className="p-3">
                    <form action={updateSubscription.bind(null, s.id)} className="flex flex-wrap gap-1">
                      <input type="hidden" name="op" value="extend" />
                      <select name="months" aria-label="Lama perpanjangan" className="rounded-lg border border-line px-2 py-1 text-xs">
                        {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} bln</option>)}
                      </select>
                      <input name="note" placeholder="Catatan transfer" aria-label="Catatan transfer" className="w-32 rounded-lg border border-line px-2 py-1 text-xs" />
                      <SubmitButton className="rounded-lg bg-brand-600 px-2 py-1 text-xs font-semibold text-white">Perpanjang</SubmitButton>
                    </form>
                  </td>
                  <td className="p-3">
                    <form action={updateSubscription.bind(null, s.id)} className="mb-1 flex gap-1">
                      <input type="hidden" name="op" value="package" />
                      <select name="package_id" aria-label="Paket" defaultValue={s.package_id} className="rounded-lg border border-line px-2 py-1 text-xs">
                        {(packages ?? []).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                      </select>
                      <SubmitButton className="rounded-lg border border-line px-2 py-1 text-xs font-semibold">Ganti</SubmitButton>
                    </form>
                    <form action={updateSubscription.bind(null, s.id)}>
                      <input type="hidden" name="op" value="expire" />
                      <ConfirmButton message="Hentikan langganan ini sekarang? Semua villa owner langsung hilang dari publik." className="rounded-lg border border-red-200 px-2 py-1 text-xs font-semibold text-red-700">Hentikan</ConfirmButton>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {(data ?? []).length === 0 && <p className="p-6 text-center text-sm text-muted">Tidak ada langganan dengan status ini.</p>}
      </div>
      <p className="mt-3 text-xs text-muted">Pembayaran via transfer ke rekening {siteConfig.name}; tidak ada transaksi di web.</p>
    </div>
  );
}
