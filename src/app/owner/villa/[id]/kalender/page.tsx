import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { addDays, todayWIB } from "@/lib/format";
import { OwnerCalendar } from "./owner-calendar";
import { SpecialPrices } from "./special-prices";

export const metadata = { title: "Kalender & harga" };

export default async function KalenderPage({ params }: PageProps<"/owner/villa/[id]/kalender">) {
  const { id } = await params;
  const { supabase, profile } = await requireUser(`/owner/villa/${id}/kalender`);
  const today = todayWIB();
  const [{ data: villa }, { data: slots }, { data: specials }] = await Promise.all([
    supabase.from("villas").select("id, name, rental_mode, open_time, close_time, price_weekday, price_hourly, ical_url, ical_synced_at, ical_error").eq("id", id).maybeSingle(),
    supabase.from("availability").select("id, date, start_time, end_time, source, note").eq("villa_id", id).gte("date", today).lte("date", addDays(today, 370)).order("date"),
    supabase.from("special_prices").select("id, start_date, end_date, price_nightly, price_hourly, label").eq("villa_id", id).gte("end_date", today).order("start_date"),
  ]);
  if (!villa) notFound();

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-brand-700">
          <Link href={profile.role === "admin" ? "/admin/villa" : "/owner"} className="underline">← {profile.role === "admin" ? "Semua villa" : "Ringkasan"}</Link>
          <Link href={`/owner/villa/${id}`} className="underline">Edit villa & harga dasar</Link>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold">Kalender · {villa.name}</h1>
        <p className="text-sm text-muted">
          Tandai tanggal yang sudah dibooking dari luar{villa.rental_mode !== "nightly" ? " (atau slot jam untuk sewa per jam)" : ""}. Perubahan langsung terlihat di halaman publik.
        </p>
      </div>
      {villa.ical_url && (
        <p className={`rounded-card p-4 text-sm ${villa.ical_error ? "bg-red-50 text-red-700" : "bg-brand-50 text-brand-900"}`}>
          {villa.ical_error
            ? `Sinkron kalender gagal: ${villa.ical_error}. Perbaiki link di halaman Edit villa.`
            : `Kalender iCal disinkronkan tiap 3 jam${villa.ical_synced_at ? `, terakhir ${new Date(villa.ical_synced_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB` : ""}. Tanggal bertanda iCal ikut berubah otomatis.`}
        </p>
      )}
      <OwnerCalendar villa={villa} slots={slots ?? []} />
      <SpecialPrices villa={villa} specials={specials ?? []} />
    </div>
  );
}
