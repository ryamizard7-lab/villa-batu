import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/dash-shell";
import { requireAdmin } from "@/lib/auth";
import { addDays, cn, formatDateID, rupiah, todayWIB } from "@/lib/format";
import { fmtTs, PageTitle } from "./ui";

export const metadata = { title: "Dashboard" };

type Daily = { villa_id: string; day: string; views: number; unique_visitors: number; wa_clicks: number; forms: number; by_source: Record<string, number>; by_device: Record<string, number> };
type Req = { villa_id: string; created_at: string; utm: Record<string, string> | null };
type Sub = { status: string; ends_at: string | null; created_at: string; packages: { name: string; price_monthly: number } | null; profiles: { full_name: string | null; email: string | null } | null };

const SOURCE: Record<string, string> = { google: "Google", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", ads: "Iklan", direct: "Langsung", whatsapp: "WhatsApp" };
const DEVICE: Record<string, string> = { mobile: "HP", desktop: "Laptop/PC", tablet: "Tablet", unknown: "Lainnya" };

function Kpi({ label, value, now, before, hint }: { label: string; value: string; now?: number; before?: number; hint?: string }) {
  const delta = now != null && before != null && before > 0 ? ((now - before) / before) * 100 : null;
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
      {delta != null ? (
        <p className={cn("mt-0.5 inline-flex items-center gap-0.5 text-xs font-semibold", delta >= 0 ? "text-brand-700" : "text-red-600")}>
          {delta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />}
          {Math.abs(delta).toFixed(0)}% <span className="font-normal text-muted">vs 30 hari sebelumnya</span>
        </p>
      ) : (
        hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>
      )}
    </div>
  );
}

/** Daftar dengan batang proporsional, tanpa pustaka grafik. */
function Bars({ rows, unit = "" }: { rows: [string, number][]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  const total = rows.reduce((s, r) => s + r[1], 0);
  if (!rows.length || !total) return <p className="text-sm text-muted">Belum ada data.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {rows.map(([k, v]) => (
        <li key={k}>
          <div className="flex justify-between gap-2">
            <span className="truncate">{k}</span>
            <span className="shrink-0 font-semibold">{v.toLocaleString("id-ID")}{unit} <span className="font-normal text-muted">· {Math.round((v / total) * 100)}%</span></span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-surface">
            <div className="h-2 rounded-full bg-brand-600" style={{ width: `${(v / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const tally = (m: Map<string, number>, k: string, n = 1) => m.set(k, (m.get(k) ?? 0) + n);
const top = (m: Map<string, number>, n = 6) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);

export default async function AdminHome() {
  const { supabase } = await requireAdmin();
  const today = todayWIB();
  const d30 = addDays(today, -29);
  const d60 = addDays(today, -59);
  const soon = addDays(today, 4);

  const [villas, owners, subs, daily, reqs, acc, changes, reports] = await Promise.all([
    supabase.from("villas").select("id, name, status, created_at"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "owner"),
    supabase.from("subscriptions").select("status, ends_at, created_at, packages(name, price_monthly), profiles(full_name, email)"),
    supabase.from("daily_stats").select("villa_id, day, views, unique_visitors, wa_clicks, forms, by_source, by_device").gte("day", d60),
    supabase.from("booking_requests").select("villa_id, created_at, utm").gte("created_at", `${d60}T00:00:00+07:00`),
    supabase.from("villas").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase.from("villa_pending_changes").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("listing_reports").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);

  const V = villas.data ?? [];
  const S = (subs.data ?? []) as unknown as Sub[];
  const D = (daily.data ?? []) as Daily[];
  const R = (reqs.data ?? []) as Req[];
  const name = new Map(V.map((v) => [v.id, v.name]));

  // Bisnis
  const live = V.filter((v) => v.status === "published" || v.status === "under_review").length;
  const paying = S.filter((s) => s.status === "active");
  const trial = S.filter((s) => s.status === "trial");
  const mrr = paying.reduce((t, s) => t + (s.packages?.price_monthly ?? 0), 0);
  const pipeline = trial.reduce((t, s) => t + (s.packages?.price_monthly ?? 0), 0);
  const decided = S.filter((s) => s.status === "active" || s.status === "expired").length;
  const conv = decided ? Math.round((paying.length / decided) * 100) : null;
  const byPkg = new Map<string, number>();
  for (const s of paying) tally(byPkg, s.packages?.name ?? "Tanpa paket", s.packages?.price_monthly ?? 0);
  const ending = S.filter((s) => (s.status === "active" || s.status === "trial") && s.ends_at && s.ends_at.slice(0, 10) <= soon)
    .sort((a, b) => (a.ends_at ?? "").localeCompare(b.ends_at ?? ""));
  const newVillas = (from: string, to = "9999") => V.filter((v) => v.created_at.slice(0, 10) >= from && v.created_at.slice(0, 10) < to).length;

  // Trafik & permintaan: 30 hari terakhir vs 30 hari sebelumnya
  const cur = D.filter((x) => x.day >= d30), prev = D.filter((x) => x.day < d30);
  const sum = (rows: Daily[], k: "views" | "unique_visitors" | "wa_clicks" | "forms") => rows.reduce((t, x) => t + x[k], 0);
  const reqDay = (r: Req) => new Date(r.created_at).toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const rCur = R.filter((r) => reqDay(r) >= d30), rPrev = R.filter((r) => reqDay(r) < d30);

  const sources = new Map<string, number>(), devices = new Map<string, number>();
  for (const x of cur) {
    for (const [k, v] of Object.entries(x.by_source ?? {})) tally(sources, SOURCE[k] ?? k, Number(v) || 0);
    for (const [k, v] of Object.entries(x.by_device ?? {})) tally(devices, DEVICE[k] ?? k, Number(v) || 0);
  }
  const campaigns = new Map<string, number>();
  for (const r of rCur) {
    const c = r.utm?.utm_campaign || r.utm?.campaign;
    if (c) tally(campaigns, `${c}${r.utm?.utm_source ? ` · ${r.utm.utm_source}` : ""}`);
  }
  const topVilla = new Map<string, number>();
  for (const r of rCur) tally(topVilla, name.get(r.villa_id) ?? "Villa terhapus");

  // Tren harian 30 hari (permintaan booking + klik WA)
  const days = Array.from({ length: 30 }, (_, i) => addDays(d30, i));
  const perDay = days.map((day) => ({
    day,
    req: rCur.filter((r) => reqDay(r) === day).length,
    wa: cur.filter((x) => x.day === day).reduce((t, x) => t + x.wa_clicks, 0),
  }));
  const peak = Math.max(1, ...perDay.map((p) => p.req + p.wa));

  const todo = [
    { href: "/admin/acc", label: "Menunggu ACC", n: acc.count ?? 0 },
    { href: "/admin/perubahan", label: "Perubahan", n: changes.count ?? 0 },
    { href: "/admin/laporan", label: "Laporan baru", n: reports.count ?? 0 },
    { href: "/admin/langganan", label: "Langganan habis ≤ 3 hari", n: ending.length },
  ].filter((t) => t.n > 0);

  return (
    <div className="space-y-6">
      <PageTitle sub={`Kinerja bisnis infovillabatu · 30 hari terakhir (${formatDateID(d30, { day: "numeric", month: "short" })} – ${formatDateID(today, { day: "numeric", month: "short" })})`}>Dashboard</PageTitle>

      {todo.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {todo.map((t) => (
            <Link key={t.href} href={t.href} className="rounded-full bg-accent-100 px-3 py-1.5 text-sm font-semibold text-accent-700 hover:brightness-95">
              {t.n} {t.label} →
            </Link>
          ))}
        </div>
      )}

      <section aria-labelledby="h-bisnis" className="space-y-3">
        <h2 id="h-bisnis" className="font-bold">Bisnis</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Pendapatan bulanan (MRR)" value={rupiah(mrr)} hint={`${paying.length} owner berbayar`} />
          <Kpi label="Potensi dari trial" value={rupiah(pipeline)} hint={`${trial.length} owner sedang trial`} />
          <Kpi label="Owner terdaftar" value={(owners.count ?? 0).toLocaleString("id-ID")} hint={conv != null ? `${conv}% lanjut bayar setelah trial` : "Belum ada trial yang selesai"} />
          <Kpi label="Villa tayang" value={live.toLocaleString("id-ID")} now={newVillas(d30)} before={newVillas(d60, d30)} hint={`${newVillas(d30)} villa baru bulan ini`} />
        </div>
      </section>

      <section aria-labelledby="h-trafik" className="space-y-3">
        <h2 id="h-trafik" className="font-bold">Turis & permintaan</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Pengunjung unik" value={sum(cur, "unique_visitors").toLocaleString("id-ID")} now={sum(cur, "unique_visitors")} before={sum(prev, "unique_visitors")} />
          <Kpi label="Detail villa dilihat" value={sum(cur, "views").toLocaleString("id-ID")} now={sum(cur, "views")} before={sum(prev, "views")} />
          <Kpi label="Permintaan booking" value={rCur.length.toLocaleString("id-ID")} now={rCur.length} before={rPrev.length} />
          <Kpi label="Klik WhatsApp" value={sum(cur, "wa_clicks").toLocaleString("id-ID")} now={sum(cur, "wa_clicks")} before={sum(prev, "wa_clicks")} />
        </div>
        <Card title="Tren harian: permintaan booking & klik WA">
          <div className="flex h-36 items-end gap-[3px]" role="img" aria-label="Grafik permintaan booking dan klik WhatsApp per hari, 30 hari terakhir">
            {perDay.map((p) => (
              <div key={p.day} className="flex h-full flex-1 flex-col justify-end" title={`${formatDateID(p.day, { day: "numeric", month: "short" })}: ${p.req} permintaan, ${p.wa} klik WA`}>
                <div className="rounded-t-sm bg-brand-300" style={{ height: `${(p.wa / peak) * 100}%` }} />
                <div className={cn("bg-brand-700", !p.wa && "rounded-t-sm")} style={{ height: `${(p.req / peak) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted">
            <span>{formatDateID(d30, { day: "numeric", month: "short" })}</span>
            <span className="flex gap-3">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-brand-700" />Permintaan</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-brand-300" />Klik WA</span>
            </span>
            <span>Hari ini</span>
          </div>
        </Card>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Sumber pengunjung"><Bars rows={top(sources)} /></Card>
        <Card title="Kampanye (UTM) yang menghasilkan permintaan">
          <Bars rows={top(campaigns)} />
          <p className="mt-3 text-xs text-muted">Buat tautan kampanye di <Link href="/admin/kampanye" className="underline">Kampanye</Link>.</p>
        </Card>
        <Card title="Villa dengan permintaan terbanyak"><Bars rows={top(topVilla)} /></Card>
        <Card title="Perangkat pengunjung"><Bars rows={top(devices)} /></Card>
        <Card title="Pendapatan per paket (MRR)">
          {byPkg.size ? (
            <ul className="divide-y divide-line text-sm">
              {top(byPkg).map(([k, v]) => (
                <li key={k} className="flex justify-between py-2"><span>{k}</span><b>{rupiah(v)}</b></li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Belum ada owner berbayar.</p>
          )}
        </Card>
        <Card title="Langganan habis ≤ 3 hari">
          {ending.length ? (
            <ul className="divide-y divide-line text-sm">
              {ending.map((s, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                  <span><b>{s.profiles?.full_name ?? s.profiles?.email}</b> · {s.packages?.name}</span>
                  <span className="text-muted">{fmtTs(s.ends_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Tidak ada.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
