import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CalendarClock, Clock, Eye, MessageCircle, Send } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { Card, Stat } from "@/components/dash-shell";
import { addDays, daysAgo, formatDateID, todayWIB } from "@/lib/format";
import { siteConfig } from "@/config/site";
import { confirmCalendar } from "./actions";
import { VillaActiveToggle } from "./villa-active-toggle";
import { ResubmitButton } from "./villa/[id]/resubmit";

export const metadata = { title: "Dashboard owner" };

const STATUS: Record<string, [string, string]> = {
  // rejected juga dipakai saat admin menurunkan villa
  submitted: ["Menunggu ACC", "bg-accent-100 text-accent-700"],
  published: ["Tayang", "bg-brand-100 text-brand-800"],
  under_review: ["Tayang · perubahan ditinjau", "bg-brand-100 text-brand-800"],
  inactive: ["Nonaktif", "bg-line text-muted"],
  rejected: ["Perlu diperbaiki", "bg-red-100 text-red-700"],
};

type Daily = { villa_id: string; day: string; views: number; unique_visitors: number; wa_clicks: number; forms: number };

function sum(rows: Daily[], from: string) {
  const r = rows.filter((x) => x.day >= from);
  const views = r.reduce((s, x) => s + x.views, 0);
  const unique = r.reduce((s, x) => s + x.unique_visitors, 0);
  const wa = r.reduce((s, x) => s + x.wa_clicks, 0);
  const forms = r.reduce((s, x) => s + x.forms, 0);
  return { views, unique, wa, forms, ctr: views ? (forms / views) * 100 : 0 };
}

export default async function OwnerHome({ searchParams }: PageProps<"/owner">) {
  const sp = await searchParams;
  const period = sp.periode === "7" ? 7 : 30;
  const { supabase, profile } = await requireUser();
  // Admin tidak punya villa sendiri; ringkasannya ada di dashboard admin.
  if (profile.role === "admin") redirect("/admin");
  const today = todayWIB();

  const [{ data: villas }, { data: sub }] = await Promise.all([
    supabase
      .from("villas")
      .select("id, name, slug, status, rejection_reason, calendar_confirmed_at")
      .eq("owner_id", profile.id)
      .order("created_at"),
    supabase
      .from("subscriptions")
      .select("status, starts_at, ends_at, packages(name, price_monthly)")
      .eq("user_id", profile.id)
      .maybeSingle(),
  ]);

  const ids = (villas ?? []).map((v) => v.id);
  const from = addDays(today, -(period - 1));
  const prevFrom = addDays(from, -period);
  const [{ data: stats }, { data: requests }, { data: pending }] = await Promise.all([
    ids.length
      ? supabase.from("daily_stats").select("villa_id, day, views, unique_visitors, wa_clicks, forms").in("villa_id", ids).gte("day", prevFrom)
      : Promise.resolve({ data: [] as Daily[] }),
    ids.length
      ? supabase.from("booking_requests").select("villa_id, check_in").in("villa_id", ids).gte("created_at", from)
      : Promise.resolve({ data: [] as { villa_id: string; check_in: string }[] }),
    ids.length
      ? supabase.from("villa_pending_changes").select("villa_id").in("villa_id", ids).eq("status", "pending")
      : Promise.resolve({ data: [] as { villa_id: string }[] }),
  ]);

  const rows = (stats ?? []) as Daily[];
  const cur = sum(rows, from);
  const prev = sum(rows.filter((r) => r.day < from), prevFrom);
  const delta = (a: number, b: number) => (b ? `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs periode lalu` : undefined);

  const topDates = Object.entries(
    (requests ?? []).reduce<Record<string, number>>((acc, r) => ((acc[r.check_in] = (acc[r.check_in] ?? 0) + 1), acc), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const pkg = (sub?.packages as unknown as { name: string; price_monthly: number } | null) ?? null;
  const daysLeft = sub?.ends_at ? Math.ceil((Date.parse(sub.ends_at) - Date.parse(today + "T00:00:00+07:00")) / 86_400_000) : null;
  // Sama dengan syarat tayang di database.
  const live = !!sub?.ends_at && ["trial", "active"].includes(sub.status) && Date.parse(sub.ends_at) > new Date().getTime();
  const pendingSet = new Set((pending ?? []).map((p) => p.villa_id));

  if (profile.role === "user" && !ids.length) {
    return (
      <Card title={`Halo, ${profile.full_name ?? "owner"}!`}>
        <p className="text-muted">
          Akunmu sudah aktif. Daftarkan villa pertamamu lewat formulir langkah demi langkah, atau minta bantuan admin
          (sebutkan email akunmu: <b className="text-ink">{profile.email}</b>).
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/daftar-villa" className="rounded-full bg-brand-600 px-6 py-3 font-bold text-white">
            Daftarkan villa
          </Link>
          <a
            href={`https://wa.me/${siteConfig.adminWhatsapp}?text=${encodeURIComponent(`Halo admin, saya ingin mendaftarkan villa. Email akun saya: ${profile.email}`)}`}
            target="_blank"
            rel="noopener"
            className="rounded-full border border-ink px-6 py-3 font-bold text-ink"
          >
            Minta bantuan admin
          </a>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {sub && daysLeft != null && daysLeft <= 3 && (
        <div className="flex flex-col gap-3 rounded-card bg-accent-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5 text-accent-700" />
            {daysLeft <= 0
              ? "Langgananmu sudah berakhir. Villa tidak tampil di publik."
              : `${sub.status === "trial" ? "Trial" : "Langganan"} berakhir dalam ${daysLeft} hari.`}
          </p>
          <a
            href={`https://wa.me/${siteConfig.adminWhatsapp}?text=${encodeURIComponent(`Halo admin, saya ingin memperpanjang langganan (${profile.email}).`)}`}
            target="_blank"
            rel="noopener"
            className="rounded-full bg-ink px-5 py-2.5 text-center text-sm font-semibold text-white"
          >
            Perpanjang via WA admin
          </a>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold">Ringkasan</h1>
          <Link href="/daftar-villa" className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface">+ Tambah villa</Link>
        </div>
        <div className="flex rounded-full border border-line bg-white p-1 text-sm font-semibold">
          {[7, 30].map((p) => (
            <Link key={p} href={`/owner?periode=${p}`} className={`rounded-full px-4 py-1.5 ${period === p ? "bg-brand-600 text-white" : ""}`}>
              {p} hari
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Dilihat" value={cur.views} hint={delta(cur.views, prev.views)} />
        <Stat label="Pengunjung unik" value={cur.unique} />
        <Stat label="Chat WhatsApp dibuka" value={cur.wa} />
        <Stat label="Form booking terkirim" value={cur.forms} hint={delta(cur.forms, prev.forms)} />
        <Stat label="Tertarik booking" value={`${cur.ctr.toFixed(1)}%`} hint="dari yang melihat, sekian persen mengisi form" />
      </div>
      <p className="text-xs text-muted">
        Cara hitung: satu pengunjung dihitung maks. 1 view per 30 menit per villa; bot dan kunjunganmu sendiri saat login
        tidak dihitung. Angka diperbarui seketika.
      </p>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card title="Villa saya">
          <ul className="divide-y divide-line">
            {(villas ?? []).map((v) => {
              const s = sum(rows.filter((r) => r.villa_id === v.id), from);
              const age = daysAgo(v.calendar_confirmed_at);
              const [label, cls] = STATUS[v.status] ?? [v.status, ""];
              return (
                <li key={v.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">{v.name}</p>
                      <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>
                      {pendingSet.has(v.id) && (
                        <span className="ml-2 inline-block rounded-full bg-accent-100 px-2.5 py-0.5 text-xs font-semibold text-accent-700">
                          Perubahan menunggu admin
                        </span>
                      )}
                      {v.status === "rejected" && v.rejection_reason && (
                        <p className="mt-1 text-sm text-red-700">Alasan: {v.rejection_reason}</p>
                      )}
                    </div>
                    {(v.status === "published" || v.status === "inactive") && (
                      <VillaActiveToggle villaId={v.id} active={v.status === "published"} />
                    )}
                  </div>
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    <span className="flex items-center gap-1"><Eye className="h-4 w-4" /> {s.views}</span>
                    <span className="flex items-center gap-1"><MessageCircle className="h-4 w-4" /> {s.wa}</span>
                    <span className="flex items-center gap-1"><Send className="h-4 w-4" /> {s.forms} form</span>
                    <span className={`flex items-center gap-1 ${age != null && age > 7 ? "text-accent-700" : ""}`}>
                      <CalendarClock className="h-4 w-4" /> Kalender {age == null ? "belum dikonfirmasi" : age === 0 ? "diperbarui hari ini" : `${age} hari lalu`}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2 text-sm font-semibold">
                    <Link href={`/owner/villa/${v.id}/kalender`} className="rounded-full bg-brand-600 px-4 py-2 text-white hover:bg-brand-700">
                      Kalender & harga khusus
                    </Link>
                    <Link href={`/owner/villa/${v.id}`} className="rounded-full border border-line px-4 py-2 hover:bg-surface">
                      Edit villa
                    </Link>
                    {v.status === "published" && (
                      <form action={confirmCalendar.bind(null, v.id)}>
                        <button className="rounded-full border border-line px-4 py-2 hover:bg-surface">Kalender masih benar</button>
                      </form>
                    )}
                    {v.status === "rejected" && <ResubmitButton villaId={v.id} />}
                    {["published", "under_review"].includes(v.status) && live && (
                      <Link href={`/villa/${v.slug}`} target="_blank" className="rounded-full px-4 py-2 text-brand-700 underline">
                        Lihat halaman
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card title="Langganan">
            {sub ? (
              <div className="space-y-1 text-sm">
                <p>
                  Paket <b>{pkg?.name ?? "-"}</b> · status <b className="capitalize">{sub.status === "trial" ? "Trial" : sub.status === "active" ? "Aktif" : sub.status === "expired" ? "Kedaluwarsa" : "Menunggu ACC"}</b>
                </p>
                {sub.ends_at && (
                  <p className="flex items-center gap-1 text-muted">
                    <Clock className="h-4 w-4" /> Berakhir {formatDateID(sub.ends_at.slice(0, 10))}
                    {daysLeft != null && daysLeft > 0 ? ` (${daysLeft} hari lagi)` : ""}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">Belum ada langganan.</p>
            )}
          </Card>
          <Card title="Tanggal paling diminta">
            {topDates.length ? (
              <ol className="space-y-1 text-sm">
                {topDates.map(([d, n]) => (
                  <li key={d} className="flex justify-between">
                    <span>{formatDateID(d)}</span>
                    <span className="font-semibold">{n} form</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">Belum ada form booking di periode ini.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
