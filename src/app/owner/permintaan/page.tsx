import Link from "next/link";
import { Card } from "@/components/dash-shell";
import { requireUser } from "@/lib/auth";
import { daysBetween, formatDateID } from "@/lib/format";
import { RequestStatus } from "./request-status";

export const metadata = { title: "Permintaan booking" };

const FILTERS = [["", "Semua"], ["new", "Baru"], ["replied", "Dibalas"], ["deal", "Deal"], ["cancelled", "Batal"]] as const;

export default async function PermintaanPage({ searchParams }: PageProps<"/owner/permintaan">) {
  const { supabase, profile } = await requireUser("/owner/permintaan");
  const { status } = await searchParams;
  const filter = FILTERS.some(([v]) => v && v === status) ? (status as string) : "";
  const { data: villas } = await supabase.from("villas").select("id, name").eq("owner_id", profile.id);
  const names = new Map((villas ?? []).map((v) => [v.id, v.name]));
  let q = supabase
    .from("booking_requests")
    .select("id, code, villa_id, mode, check_in, check_out, start_time, end_time, arrival_time, guests, status, created_at")
    .in("villa_id", [...names.keys()])
    .order("created_at", { ascending: false })
    .limit(200);
  if (filter) q = q.eq("status", filter);
  const { data } = names.size ? await q : { data: [] };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Permintaan booking</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Setiap tamu yang mengirim form tercatat di sini. Cocokkan <b>kode</b> dengan pesan WhatsApp-nya. Nama dan nomor tamu hanya ada di WhatsApp. Pilih <b>Deal</b> supaya tanggalnya otomatis terisi di kalender.
        </p>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto text-sm font-semibold">
        {FILTERS.map(([v, l]) => (
          <Link key={l} href={v ? `/owner/permintaan?status=${v}` : "/owner/permintaan"} className={`shrink-0 rounded-full border px-4 py-2 ${filter === v ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white"}`}>
            {l}
          </Link>
        ))}
      </div>
      {(data ?? []).length === 0 ? (
        <Card>
          <p className="text-sm text-muted">{filter ? "Tidak ada permintaan dengan status ini." : "Belum ada permintaan. Saat tamu mengirim form booking, permintaannya muncul di sini."}</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {(data ?? []).map((r) => (
            <li key={r.id} className="flex flex-col gap-3 rounded-card border border-line bg-white p-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="text-xs text-muted">
                  <span className="mr-2 rounded-md bg-surface px-2 py-0.5 font-mono text-sm font-bold text-ink">{r.code}</span>
                  {new Date(r.created_at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB
                </p>
                <p className="mt-1 font-bold">{names.get(r.villa_id)}</p>
                <p className="text-sm">
                  {r.mode === "nightly" && r.check_out
                    ? `${formatDateID(r.check_in)} sampai ${formatDateID(r.check_out)} · ${daysBetween(r.check_in, r.check_out)} malam`
                    : `${formatDateID(r.check_in)}, jam ${r.start_time?.slice(0, 5)} sampai ${r.end_time?.slice(0, 5)}`}
                  {" · "}{r.guests} orang
                  {r.mode === "nightly" && r.arrival_time ? ` · datang ±${r.arrival_time.slice(0, 5)}` : ""}
                </p>
              </div>
              <RequestStatus id={r.id} status={r.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
