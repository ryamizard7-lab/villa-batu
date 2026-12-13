"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { photoUrl } from "@/lib/format";
import { compressImage } from "@/lib/image";
import { deletePhoto, setCover } from "./actions";

type Photo = { id: string; storage_path: string; is_cover: boolean; sort_order: number };

export function PhotoManager({ villaId, photos, maxPhotos, isAdmin }: { villaId: string; photos: Photo[]; maxPhotos: number; isAdmin: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok?: boolean } | null>(null);
  const setMsg = (text: string | null) => setNote(text ? { text } : null);
  const [pending, start] = useTransition();

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setMsg(null);
    const room = isAdmin ? files.length : maxPhotos - photos.length;
    if (room <= 0) return setMsg(`Paketmu memuat maksimal ${maxPhotos} foto.`);
    setBusy(true);
    const sb = createClient();
    let order = Math.max(0, ...photos.map((p) => p.sort_order)) + 1;
    let failed = 0;
    let first = photos.length === 0;
    for (const file of Array.from(files).slice(0, room)) {
      try {
        const { blob, ext } = await compressImage(file);
        const path = `${villaId}/${crypto.randomUUID()}.${ext}`;
        const up = await sb.storage.from("villa-photos").upload(path, blob, { contentType: blob.type });
        if (up.error) throw up.error;
        const ins = await sb.from("villa_photos").insert({ villa_id: villaId, storage_path: path, sort_order: order++, is_cover: first });
        if (ins.error) {
          await sb.storage.from("villa-photos").remove([path]);
          setMsg(ins.error.message.includes("maks") ? ins.error.message : "Gagal menyimpan foto.");
          break;
        }
        first = false;
      } catch {
        failed++;
      }
    }
    if (failed) setMsg(`${failed} foto gagal diunggah. Pakai format JPG atau PNG, lalu coba lagi.`);
    if (files.length > room) setMsg(`Paketmu memuat maksimal ${maxPhotos} foto.`);
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <section className="rounded-card border border-line bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Foto</h2>
          <p className="text-sm text-muted">{photos.length} dari maks. {maxPhotos} foto · minimal 3. Tekan bintang untuk memilih foto sampul.</p>
        </div>
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Tambah foto
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>
      {note && <p className={`mb-3 text-sm ${note.ok ? "font-semibold text-brand-800" : "text-red-600"}`} role="status">{note.text}</p>}
      {photos.length === 0 && <p className="rounded-xl bg-surface p-6 text-center text-sm text-muted">Belum ada foto. Foto pertama otomatis jadi sampul.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((p) => (
          <div key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-surface">
            <Image src={photoUrl(p.storage_path)} alt="" fill sizes="200px" className="object-cover" quality={70} />
            {p.is_cover && <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-0.5 text-xs font-bold">Sampul</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 p-2">
              {!p.is_cover && (
                <button type="button" disabled={pending} onClick={() => start(async () => setNote(await setCover(villaId, p.id)))} className="grid h-9 w-9 place-items-center rounded-full bg-white/90" aria-label="Jadikan sampul" title="Jadikan sampul">
                  <Star className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() => confirm("Hapus foto ini?") && start(async () => setMsg(await deletePhoto(villaId, p.id)))}
                className="grid h-9 w-9 place-items-center rounded-full bg-white/90"
                aria-label="Hapus foto"
                title="Hapus foto"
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
