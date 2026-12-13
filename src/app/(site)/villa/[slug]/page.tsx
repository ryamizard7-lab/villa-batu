import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, BedDouble, Bath, CalendarClock, FileCheck2, Flag, Info, MapPin, MessageSquareText, ShieldCheck, Star, Users } from "lucide-react";
import { Gallery } from "@/components/gallery";
import { BookingPanel } from "@/components/booking-panel";
import { FacilityIcon } from "@/components/facility-icon";
import { TrackOnMount } from "@/components/track-on-mount";
import { SectionTabs } from "@/components/section-tabs";
import { NearbyPlaces } from "@/components/nearby-places";
import { getVillaBySlug } from "@/lib/villas";
import { areaLabel, daysAgo, photoUrl, rupiah, startingPrice } from "@/lib/format";
import { siteConfig } from "@/config/site";

const TABS = [
  { id: "info", label: "Info umum" },
  { id: "fasilitas", label: "Fasilitas" },
  { id: "lokasi", label: "Lokasi" },
  { id: "kebijakan", label: "Kebijakan" },
  { id: "review", label: "Review" },
];

export const revalidate = 30; // perubahan kalender tampil ≤ 1 menit (FR-07)

export async function generateMetadata({ params }: PageProps<"/villa/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getVillaBySlug(slug);
  if (!data) return { title: "Villa tidak ditemukan" };
  const { villa, photos } = data;
  const p = startingPrice(villa);
  const description = `${villa.name} di ${villa.village ? villa.village + ", " : ""}${areaLabel(villa.area)}, Kota Batu. Kapasitas ${villa.capacity} orang, ${villa.bedrooms} kamar, mulai ${rupiah(p.amount)}/${p.unit}. Langsung dari owner via WhatsApp.`;
  return {
    title: `${villa.name} · Villa ${areaLabel(villa.area).replace("Kec. ", "")}`,
    description,
    alternates: { canonical: `/villa/${villa.slug}` },
    openGraph: { title: villa.name, description, images: photos[0] ? [photoUrl(photos[0].storage_path)] : [] },
  };
}

export default async function VillaDetailPage({ params, searchParams }: PageProps<"/villa/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const data = await getVillaBySlug(slug);
  if (!data) notFound();
  const { villa, photos, facilities, customFacilities, specials, booked, nearby } = data;

  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const calAge = daysAgo(villa.calendar_confirmed_at);
  const p = startingPrice(villa);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: villa.name,
    description: villa.description,
    image: photos.slice(0, 5).map((ph) => photoUrl(ph.storage_path)),
    url: `${siteConfig.url}/villa/${villa.slug}`,
    address: {
      "@type": "PostalAddress",
      addressLocality: villa.village ?? areaLabel(villa.area),
      addressRegion: "Kota Batu, Jawa Timur",
      addressCountry: "ID",
    },
    ...(villa.latitude && villa.longitude
      ? { geo: { "@type": "GeoCoordinates", latitude: villa.latitude, longitude: villa.longitude } }
      : {}),
    priceRange: `${rupiah(p.amount)} / ${p.unit}`,
    ...(villa.rating_count > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: villa.rating_avg, reviewCount: villa.rating_count } }
      : {}),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <TrackOnMount type="lihat_detail" villaId={villa.id} />

      <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{villa.name}</h1>
      <div className="mb-4 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {villa.rating_count > 0 && (
          <span className="flex items-center gap-1 font-semibold">
            <Star className="h-4 w-4 fill-ink" /> {Number(villa.rating_avg).toFixed(1)} · {villa.rating_count} ulasan
          </span>
        )}
        <span className="text-muted">
          {villa.village ? `${villa.village}, ` : ""}
          {areaLabel(villa.area)}, Kota Batu
        </span>
      </div>

      <Gallery photos={photos} name={villa.name} />

      <SectionTabs tabs={TABS} />

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0 space-y-8">
          <section id="info" className="scroll-mt-36 space-y-6 border-b border-line pb-8">
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-ink">
              <span className="flex items-center gap-1.5"><Users className="h-5 w-5 text-brand-600" /> Maks. {villa.capacity} orang</span>
              <span className="flex items-center gap-1.5"><BedDouble className="h-5 w-5 text-brand-600" /> {villa.bedrooms} kamar</span>
              <span className="flex items-center gap-1.5"><Bath className="h-5 w-5 text-brand-600" /> {villa.bathrooms} kamar mandi</span>
            </p>
            <div className="space-y-3">
              {villa.owner_verified && (
                <div className="flex gap-3">
                  <BadgeCheck className="h-6 w-6 shrink-0 text-brand-600" />
                  <div>
                    <p className="font-bold">Owner Terverifikasi</p>
                    <p className="text-sm text-muted">Identitas, bukti kepemilikan, dan lokasi sudah dicek tim {siteConfig.name}.</p>
                  </div>
                </div>
              )}
              {villa.relation === "manager" && (
                <div className="flex gap-3">
                  <Info className="h-6 w-6 shrink-0 text-brand-600" />
                  <div>
                    <p className="font-bold">Dikelola pengelola</p>
                    <p className="text-sm text-muted">Villa ini dipasarkan oleh pengelola resmi dengan surat kuasa dari pemilik.</p>
                  </div>
                </div>
              )}
              {villa.has_nib && (
                <div className="flex gap-3">
                  <FileCheck2 className="h-6 w-6 shrink-0 text-brand-600" />
                  <div>
                    <p className="font-bold">Berizin (NIB)</p>
                    <p className="text-sm text-muted">Nomor Induk Berusaha sudah dicocokkan admin.</p>
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <CalendarClock className="h-6 w-6 shrink-0 text-brand-600" />
                <div>
                  <p className="font-bold">
                    {calAge == null ? "Kalender belum dikonfirmasi" : calAge === 0 ? "Kalender diperbarui hari ini" : `Kalender diperbarui ${calAge} hari lalu`}
                  </p>
                  {calAge != null && calAge > 14 && (
                    <p className="text-sm text-accent-700">Kalender mungkin belum diperbarui. Pastikan lagi ke owner.</p>
                  )}
                </div>
              </div>
            </div>
            {villa.description && (
              <div>
                <h2 className="mb-2 text-xl font-bold">Tentang villa</h2>
                <p className="whitespace-pre-line leading-relaxed text-ink/90">{villa.description}</p>
              </div>
            )}
          </section>

          <section id="fasilitas" className="scroll-mt-36 border-b border-line pb-8">
            <h2 className="mb-4 text-xl font-bold">Fasilitas</h2>
            {facilities.length + customFacilities.length > 0 ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {facilities.map((f) => (
                  <li key={f.id} className="flex items-center gap-3">
                    <FacilityIcon name={f.icon} className="h-5 w-5 text-brand-700" /> {f.name}
                  </li>
                ))}
                {customFacilities.map((name) => (
                  <li key={name} className="flex min-w-0 items-center gap-3">
                    <FacilityIcon name={null} className="h-5 w-5 shrink-0 text-brand-700" /> <span className="min-w-0 break-words">{name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">Owner belum mengisi fasilitas. Tanyakan langsung lewat WhatsApp.</p>
            )}
          </section>

          <section id="lokasi" className="scroll-mt-36 space-y-5 border-b border-line pb-8">
            <div>
              <h2 className="mb-1 text-xl font-bold">Lokasi & sekitar villa</h2>
              <p className="flex items-start gap-1.5 text-muted">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                {villa.village ? `${villa.village}, ` : ""}
                {areaLabel(villa.area)}, Kota Batu. Alamat lengkap diberikan owner saat konfirmasi.
              </p>
            </div>
            {villa.latitude && villa.longitude && (
              <iframe
                title={`Peta lokasi ${villa.name}`}
                className="h-72 w-full rounded-card border border-line"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                src={`https://maps.google.com/maps?q=${villa.latitude},${villa.longitude}&z=14&output=embed`}
              />
            )}
            <NearbyPlaces places={nearby} />
          </section>

          <section id="kebijakan" className="scroll-mt-36 space-y-6 border-b border-line pb-8">
            <h2 className="text-xl font-bold">Kebijakan</h2>
            {villa.rules ? (
              <div>
                <h3 className="mb-2 font-bold">Aturan villa</h3>
                <ul className="list-inside list-disc space-y-1 text-ink/90">
                  {villa.rules.split("\n").filter(Boolean).map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-muted">Owner belum menulis aturan villa. Tanyakan jam check-in, DP, dan pembatalan lewat WhatsApp.</p>
            )}
            <div className="rounded-card bg-brand-50 p-5">
              <h3 className="mb-2 flex items-center gap-2 font-bold text-brand-900">
                <ShieldCheck className="h-5 w-5" /> Tips aman bertransaksi
              </h3>
              <ul className="list-inside list-disc space-y-1 text-sm text-brand-900">
                {villa.verified_bank_name && (
                  <li>
                    Transfer hanya ke rekening atas nama <b>{villa.verified_bank_name}</b>.
                  </li>
                )}
                <li>Minta foto atau video terbaru villa sebelum membayar DP.</li>
                <li>Simpan bukti chat dan bukti transfer.</li>
                <li>{siteConfig.name} tidak pernah meminta pembayaran ke rekening kami untuk sewa villa.</li>
              </ul>
              <Link href={`/bantuan?villa=${villa.slug}#laporkan`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-800 underline">
                <Flag className="h-4 w-4" /> Laporkan listing ini
              </Link>
            </div>
          </section>

          <section id="review" className="scroll-mt-36">
            <h2 className="mb-3 text-xl font-bold">Review</h2>
            <div className="flex flex-col items-center rounded-card border border-dashed border-line px-6 py-10 text-center">
              <MessageSquareText className="mb-3 h-10 w-10 text-brand-600" />
              <p className="text-lg font-bold">Segera hadir</p>
              <p className="mt-1 max-w-sm text-sm text-muted">
                Ulasan dari tamu yang sudah menginap akan tampil di sini. Fitur ini sedang kami siapkan.
              </p>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-36 lg:self-start">
          <BookingPanel
            villa={villa}
            booked={booked}
            specials={specials}
            initial={{ checkIn: str("checkin"), checkOut: str("checkout"), guests: Number(str("tamu")) || undefined }}
          />
        </aside>
      </div>

      {/* Bar bawah di HP */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-line bg-white px-4 py-3 lg:hidden">
        <p className="text-sm">
          <b>{rupiah(p.amount)}</b> <span className="text-muted">/ {p.unit}</span>
        </p>
        <a href="#booking" className="rounded-full bg-accent-400 px-5 py-3 text-sm font-bold text-ink">
          Cek tanggal
        </a>
      </div>
    </div>
  );
}
