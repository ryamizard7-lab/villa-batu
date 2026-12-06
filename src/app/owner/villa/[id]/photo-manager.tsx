"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { photoUrl } from "@/lib/format";
import { deletePhoto, setCover } from "./actions";

type Photo = { id: string; storage_path: string; is_cover: boolean; sort_order: number };

/** Kompres ke lebar maks. 1600 px dan WebP (FR-06). */
async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bmp.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("compress"))), "image/webp", 0.82));
}

export function PhotoManager({ villaId, photos, maxPhotos, isAdmin }: { villaId: string; photos: Photo[]; maxPhotos: number; isAdmin: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setMsg(null);
    const room = isAdmin ? files.length : maxPhotos - photos.length;
    if (room <= 0) return setMsg(`Paket Anda maks. ${maxPhotos} foto`);
    setBusy(true);
    const sb = createClient();
    let order = Math.max(0, ...photos.map((p) => p.sort_order)) + 1;
    for (const file of Array.from(files).slice(0, room)) {
      try {
        const blob = await compress(file);
        const path = `${villaId}/${crypto.randomUUID()}.webp`;
        const up = await sb.storage.from("villa-photos").upload(path, blob, { contentType: "image/webp" });
        if (up.error) throw up.error;
        const ins = await sb.from("villa_photos").insert({ villa_id: villaId, storage_path: path, sort_order: order++, is_cover: photos.length === 0 && order === 2 });
        if (ins.error) {
          await sb.storage.from("villa-photos").remove([path]);
          setMsg(ins.error.message.includes("maks") ? ins.error.message : "Gagal menyimpan foto.");
          break;
        }
      } catch {
        setMsg("Gagal mengunggah salah satu foto.");
      }
    }
    if (files.length > room) setMsg(`Paket Anda maks. ${maxPhotos} foto`);
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <section className="rounded-card border border-line bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Foto</h2>
          <p className="text-sm text-muted">{photos.length} dari maks. {maxPhotos} foto · otomatis dikompres</p>
        </div>
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Tambah foto
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>
      {msg && <p className="mb-3 text-sm text-red-600" role="alert">{msg}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((p) => (
          <div key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-surface">
            <Image src={photoUrl(p.storage_path)} alt="" fill sizes="200px" className="object-cover" quality={70} />
            {p.is_cover && <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-0.5 text-xs font-bold">Sampul</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 p-2">
              {!p.is_cover && (
                <button type="button" disabled={pending} onClick={() => start(async () => setMsg(await setCover(villaId, p.id)))} className="grid h-9 w-9 place-items-center rounded-full bg-white/90" aria-label="Jadikan sampul">
                  <Star className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() => confirm("Hapus foto ini?") && start(async () => deletePhoto(villaId, p.id, p.storage_path))}
                className="grid h-9 w-9 place-items-center rounded-full bg-white/90"
                aria-label="Hapus foto"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
