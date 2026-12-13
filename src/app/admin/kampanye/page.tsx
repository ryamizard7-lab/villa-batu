import { Card } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";
import { addDays, todayWIB } from "@/lib/format";
import { input, btnGhost, PageTitle } from "../ui";

export const metadata = { title: "Kampanye" };

type Row = { key: string; source: string; campaign: string; forms: number; wa: number; views: number };

export default async function Campaigns({ searchParams }: PageProps<"/admin/kampanye">) {
  const { supabase } = await requireAdmin();
  const { hari } = await searchParams;
  const days = [7, 30, 90].includes(Number(hari)) ? Number(hari) : 30;
  const since = addDays(todayWIB(), -days);
  const [{ data: forms }, { data: events }] = await Promise.all([
    supabase.from("booking_requests").select("utm").gte("created_at", since).limit(10000),
    supabase.from("events").select("type, source, utm").in("type", ["lihat_detail", "klik_wa"]).gte("created_at", since).limit(50000),
  ]);

  const rows = new Map<string, Row>();
  const pick = (utm: unknown, src?: string | null) => {
    const u = (utm ?? {}) as Record<string, string>;
    const source = u.utm_source ?? u.source ?? src ?? "direct";
    const campaign = u.utm_campaign ?? u.campaign ?? "(tanpa kampanye)";
    const key = `${source}|${campaign}`;
    if (!rows.has(key)) rows.set(key, { key, source, campaign, forms: 0, wa: 0, views: 0 });
    return rows.get(key)!;
  };
  for (const f of forms ?? []) pick(f.utm).forms++;
  for (const e of events ?? []) {
    const r = pick(e.utm, e.source);
    if (e.type === "klik_wa") r.wa++;
    else r.views++;
  }
  const list = [...rows.values()].sort((a, b) => b.forms - a.forms || b.views - a.views);

  return (
    <div>
      <PageTitle sub="Form booking yang terkirim per sumber & kampanye UTM, untuk menilai iklan.">Kampanye</PageTitle>
      <form className="mb-4 flex gap-2">
        <select name="hari" defaultValue={String(days)} className={input}>
          <option value="7">7 hari</option><option value="30">30 hari</option><option value="90">90 hari</option>
        </select>
        <button className={btnGhost}>Tampilkan</button>
      </form>
      <Card>
        {list.length === 0 ? (
          <p className="text-sm text-muted">Belum ada data pada periode ini.</p>
        ) : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-xs uppercase text-muted">
              <tr><th className="py-2">Sumber</th><th>Kampanye</th><th className="text-right">Dilihat</th><th className="text-right">Klik WA</th><th className="text-right">Form terkirim</th><th className="text-right">Konversi</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((r) => (
                <tr key={r.key}>
                  <td className="py-2 font-semibold">{r.source}</td>
                  <td>{r.campaign}</td>
                  <td className="text-right">{r.views}</td>
                  <td className="text-right">{r.wa}</td>
                  <td className="text-right font-bold">{r.forms}</td>
                  <td className="text-right">{r.views ? `${((r.forms / r.views) * 100).toFixed(1)}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}
