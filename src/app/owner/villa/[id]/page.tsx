import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { VillaForm } from "./villa-form";
import { PhotoManager } from "./photo-manager";
import { NearbyManager } from "./nearby-manager";
import { CancelChange } from "./cancel-change";
import { DocumentUpload, ResubmitButton } from "./resubmit";

const FIELD: Record<string, string> = {
  name: "nama villa", address: "alamat", latitude: "titik peta", longitude: "titik peta", wa_number: "nomor WA", cover_photo_id: "foto sampul",
};

export const metadata = { title: "Edit villa" };

export default async function EditVillaPage({ params, searchParams }: PageProps<"/owner/villa/[id]">) {
  const { id } = await params;
  const pesan = (await searchParams).pesan;
  const { supabase, profile } = await requireUser(`/owner/villa/${id}`);
  const [{ data: villa }, { data: contact }, { data: facilities }, { data: chosen }, { data: photos }, { data: pending }, { data: nearby }, { data: custom }] = await Promise.all([
    supabase.from("villas").select("*").eq("id", id).maybeSingle(),
    supabase.from("villa_contacts").select("wa_number").eq("villa_id", id).maybeSingle(),
    supabase.from("facilities").select("id, name").order("sort_order"),
    supabase.from("villa_facilities").select("facility_id").eq("villa_id", id),
    supabase.from("villa_photos").select("id, storage_path, is_cover, sort_order").eq("villa_id", id).order("is_cover", { ascending: false }).order("sort_order"),
    supabase.from("villa_pending_changes").select("changes, created_at").eq("villa_id", id).eq("status", "pending"),
    supabase.from("villa_nearby_places").select("id, category, name, distance_m, source").eq("villa_id", id).order("distance_m"),
    supabase.from("villa_custom_facilities").select("name").eq("villa_id", id).order("sort_order"),
  ]);
  if (!villa) notFound();

  const { data: limit } = await supabase
    .from("subscriptions")
    .select("packages(max_photos)")
    .eq("user_id", villa.owner_id)
    .maybeSingle();
  const maxPhotos = (limit?.packages as unknown as { max_photos: number } | null)?.max_photos ?? 10;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-brand-700">
          <Link href={profile.role === "admin" ? "/admin/villa" : "/owner"} className="underline">← {profile.role === "admin" ? "Semua villa" : "Ringkasan"}</Link>
          <Link href={`/owner/villa/${id}/kalender`} className="underline">Kalender & harga khusus</Link>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold">Edit · {villa.name}</h1>
        {profile.role === "admin" && <p className="text-sm text-accent-700">Kamu mengubah villa ini sebagai admin (atas nama owner).</p>}
      </div>
      {typeof pesan === "string" && (
        <p className="rounded-card bg-brand-50 p-4 font-semibold text-brand-900" role="status">{pesan}</p>
      )}
      {villa.status === "submitted" && (
        <div className="rounded-card bg-accent-50 p-4 text-sm text-accent-700">
          <b>Menunggu ACC admin.</b>{" "}
          {(photos ?? []).length < 3 ? `Tambahkan ${3 - (photos ?? []).length} foto lagi supaya bisa disetujui.` : "Data sudah cukup. Kamu masih bisa mengubah isian selama menunggu."}
        </div>
      )}
      {villa.status === "rejected" && (
        <div className="space-y-3 rounded-card bg-red-50 p-4 text-sm text-red-800">
          <p><b>Perlu diperbaiki.</b> {villa.rejection_reason ?? "Hubungi admin untuk alasannya."}</p>
          <p>Perbaiki datanya, tekan Simpan, unggah dokumen baru bila diminta, lalu ajukan ulang.</p>
          <DocumentUpload villaId={id} userId={villa.owner_id} relation={villa.relation} />
          <ResubmitButton villaId={id} />
        </div>
      )}
      {(pending ?? []).length > 0 && (
        <div className="rounded-card bg-accent-50 p-4 text-sm text-accent-700">
          Ada perubahan yang menunggu persetujuan admin:{" "}
          {[...new Set((pending ?? []).flatMap((p) => Object.keys(p.changes as object).map((k) => FIELD[k] ?? k)))].join(", ")}. Villa tetap memakai data lama sampai disetujui.
          {villa.owner_id === profile.id && <CancelChange villaId={id} />}
        </div>
      )}
      <PhotoManager villaId={id} photos={photos ?? []} maxPhotos={maxPhotos} isAdmin={profile.role === "admin"} />
      <VillaForm
        villa={villa}
        waNumber={contact?.wa_number ?? ""}
        facilities={facilities ?? []}
        chosen={(chosen ?? []).map((c) => c.facility_id)}
        custom={(custom ?? []).map((c) => c.name)}
      />
      <NearbyManager villaId={id} places={nearby ?? []} hasCoords={villa.latitude != null && villa.longitude != null} />
    </div>
  );
}
