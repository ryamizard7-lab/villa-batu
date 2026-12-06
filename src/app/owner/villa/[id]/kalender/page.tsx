import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { addDays, todayWIB } from "@/lib/format";
import { OwnerCalendar } from "./owner-calendar";
import { SpecialPrices } from "./special-prices";

export const metadata = { title: "Kalender & harga" };

export default async function KalenderPage({ params }: PageProps<"/owner/villa/[id]/kalender">) {
  const { id } = await params;
  const { supabase } = await requireUser(`/owner/villa/${id}/kalender`);
  const today = todayWIB();
  const [{ data: villa }, { data: slots }, { data: specials }] = await Promise.all([
    supabase.from("villas").select("id, name, rental_mode, open_time, close_time, price_weekday, price_hourly").eq("id", id).maybeSingle(),
    supabase.from("availability").select("id, date, start_time, end_time, source, note").eq("villa_id", id).gte("date", today).lte("date", addDays(today, 370)).order("date"),
    supabase.from("special_prices").select("id, start_date, end_date, price_nightly, price_hourly, label").eq("villa_id", id).gte("end_date", today).order("start_date"),
  ]);
  if (!villa) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/owner" className="text-sm text-brand-700 underline">← Ringkasan</Link>
        <h1 className="mt-1 text-2xl font-extrabold">Kalender · {villa.name}</h1>
        <p className="text-sm text-muted">
          Tandai tanggal yang sudah dibooking dari luar {villa.rental_mode !== "nightly" ? "(atau slot jam untuk sewa per jam)" : ""}. Perubahan langsung terlihat di halaman publik.
        </p>
      </div>
      <OwnerCalendar villa={villa} slots={slots ?? []} />
      <SpecialPrices villa={villa} specials={specials ?? []} />
    </div>
  );
}
