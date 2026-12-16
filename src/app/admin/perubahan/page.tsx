import Image from "next/image";
import { SubmitButton } from "@/components/submit-button";
import { photoUrl } from "@/lib/format";
import { Card } from "@/components/dash-shell";
import { ConfirmButton } from "@/components/confirm-button";
import { requireAdmin } from "@/lib/auth";
import { decideChange } from "../actions";
import { btn, btnDanger, fmtTs, Flash, PageTitle } from "../ui";

export const metadata = { title: "Perubahan menunggu" };

const LABEL: Record<string, string> = {
  name: "Nama villa",
  address: "Alamat",
  latitude: "Latitude",
  longitude: "Longitude",
  wa_number: "Nomor WA",
  cover_photo_id: "Foto sampul",
};

function Photo({ path }: { path?: string }) {
  if (!path) return <>foto sudah dihapus</>;
  return <Image src={photoUrl(path)} alt="" width={160} height={120} className="h-28 w-40 rounded-lg object-cover" quality={70} />;
}

export default async function Changes({ searchParams }: PageProps<"/admin/perubahan">) {
  const { supabase } = await requireAdmin();
  const { pesan } = await searchParams;
  const { data } = await supabase
    .from("villa_pending_changes")
    .select("id, villa_id, changes, created_at, villas(name, address, latitude, longitude, villa_contacts(wa_number))")
    .eq("status", "pending")
    .order("created_at");

  const vids = [...new Set((data ?? []).map((c) => c.villa_id))];
  const { data: ph } = vids.length ? await supabase.from("villa_photos").select("id, villa_id, storage_path, is_cover").in("villa_id", vids) : { data: [] };
  const photos = ph ?? [];

  return (
    <div>
      <PageTitle sub="Perubahan nama, alamat, titik peta, nomor WA, dan foto sampul dari owner perlu dicek dulu.">Perubahan menunggu</PageTitle>
      <Flash pesan={pesan} />
      {(data ?? []).length === 0 && <Card><p className="text-sm text-muted">Tidak ada perubahan yang menunggu.</p></Card>}
      <div className="space-y-4">
        {(data ?? []).map((c) => {
          const v = c.villas as unknown as Record<string, unknown> & { name: string; villa_contacts: { wa_number: string } | { wa_number: string }[] | null };
          const contact = Array.isArray(v?.villa_contacts) ? v.villa_contacts[0] : v?.villa_contacts;
          const cur: Record<string, unknown> = { ...v, wa_number: contact?.wa_number };
          return (
            <Card key={c.id} title={v?.name ?? "Villa"} action={<span className="text-sm text-muted">{fmtTs(c.created_at)}</span>}>
              <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-sm">
                <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-1">Kolom</th><th>Sekarang</th><th>Diusulkan</th></tr></thead>
                <tbody>
                  {Object.entries(c.changes as Record<string, unknown>).map(([k, val]) => (
                    <tr key={k} className="border-t border-line">
                      <td className="py-2 font-semibold">{LABEL[k] ?? k}</td>
                      <td className="py-2 text-muted">{k === "cover_photo_id" ? <Photo path={photos.find((p) => p.villa_id === c.villa_id && p.is_cover)?.storage_path} /> : String(cur[k] ?? "—")}</td>
                      <td className="py-2">{k === "cover_photo_id" ? <Photo path={photos.find((p) => p.id === val)?.storage_path} /> : String(val ?? "—")}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              {"latitude" in (c.changes as object) || "longitude" in (c.changes as object) ? (
                <p className="mt-2 text-sm">
                  <a className="text-brand-700 underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${(c.changes as Record<string, unknown>).latitude ?? cur.latitude},${(c.changes as Record<string, unknown>).longitude ?? cur.longitude}`}>Lihat titik usulan di Google Maps</a>
                </p>
              ) : null}
              <div className="mt-4 flex gap-2">
                <form action={decideChange.bind(null, c.id, true)}><SubmitButton className={btn}>Setujui & terapkan</SubmitButton></form>
                <form action={decideChange.bind(null, c.id, false)}><ConfirmButton className={btnDanger} message="Tolak usulan ini? Villa tetap memakai data lama.">Tolak</ConfirmButton></form>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
