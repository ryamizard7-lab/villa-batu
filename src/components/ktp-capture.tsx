"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, ImageUp, Loader2, RotateCcw, ScanLine, X } from "lucide-react";
import { cn } from "@/lib/format";
import { KTP_FIELDS, parseKtp, type KtpData } from "@/lib/ktp";

const RATIO = 85.6 / 54; // ukuran kartu KTP

/** Siapkan gambar untuk OCR: abu-abu, kontras tinggi, area pas foto dikosongkan. */
function prepare(src: HTMLCanvasElement) {
  const w = 1600;
  const h = Math.round((w * src.height) / src.width);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(src, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;
  const hist = new Array(256).fill(0);
  for (let i = 0; i < px.length; i += 4) {
    const g = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    px[i] = g;
    hist[g]++;
  }
  // Ambang otomatis (Otsu) supaya tulisan hitam terpisah dari latar biru KTP.
  const total = w * h;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; thr = t; }
  }
  for (let i = 0; i < px.length; i += 4) {
    const v = px[i] > thr ? 255 : 0;
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = "#fff";
  ctx.fillRect(Math.round(w * 0.7), Math.round(h * 0.22), w, h);
  return c;
}

async function readKtp(canvas: HTMLCanvasElement, onProgress: (p: number) => void): Promise<KtpData> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("ind", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress(0.3 + m.progress * 0.7);
      else if (m.status?.startsWith("loading")) onProgress(Math.min(0.3, m.progress * 0.3));
    },
  });
  try {
    await worker.setParameters({ preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(prepare(canvas));
    return parseKtp(data.text);
  } finally {
    await worker.terminate();
  }
}

function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}

const toFile = (c: HTMLCanvasElement) =>
  new Promise<File>((res) => c.toBlob((b) => res(new File([b!], "ktp.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9));

/** Foto KTP dengan bingkai panduan, lalu isi data KTP otomatis (tetap bisa diedit). */
export function KtpCapture({
  file,
  data,
  onFile,
  onData,
}: {
  file: File | null;
  data: KtpData;
  onFile: (f: File | null) => void;
  onData: (d: KtpData) => void;
}) {
  const [camera, setCamera] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [reading, setReading] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const gallery = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => stop, []);

  async function openCamera() {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      gallery.current?.click();
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      stream.current = s;
      // Kamera depan / webcam laptop ditampilkan seperti cermin; kamera belakang tidak.
      setMirror(s.getVideoTracks()[0]?.getSettings().facingMode !== "environment");
      setCamera(true);
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      });
    } catch {
      setCamError("Kamera tidak bisa dibuka. Izinkan akses kamera di browser, atau pilih foto KTP dari galeri.");
    }
  }

  function closeCamera() {
    stop();
    setCamera(false);
  }

  async function process(canvas: HTMLCanvasElement) {
    onFile(await toFile(canvas));
    setNote(null);
    setReading(0);
    try {
      const found = await readKtp(canvas, setReading);
      const filled = KTP_FIELDS.filter((f) => found[f.key]).length;
      // Hanya isi kolom yang terbaca; isian yang sudah diketik owner tidak ditimpa dengan kosong.
      onData(Object.fromEntries(KTP_FIELDS.map((f) => [f.key, found[f.key] || data[f.key]])) as KtpData);
      setNote(
        found.nik.length === 16 && filled >= 6
          ? "Data KTP terisi otomatis. Cek lagi setiap kolom dan perbaiki kalau ada yang salah."
          : "Sebagian data belum terbaca. Lengkapi kolom yang kosong, atau foto ulang di tempat terang tanpa pantulan cahaya.",
      );
    } catch {
      setNote("KTP belum bisa dibaca otomatis. Isi datanya di bawah, foto KTP tetap tersimpan.");
    } finally {
      setReading(null);
    }
  }

  function capture() {
    const v = video.current, f = frame.current;
    if (!v || !f || !v.videoWidth) return;
    // Potong tepat di dalam bingkai (video tampil "object-cover").
    const vr = v.getBoundingClientRect(), fr = f.getBoundingClientRect();
    const scale = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight);
    const offX = (v.videoWidth * scale - vr.width) / 2, offY = (v.videoHeight * scale - vr.height) / 2;
    const sw = fr.width / scale, sh = fr.height / scale;
    let sx = (fr.left - vr.left + offX) / scale;
    const sy = (fr.top - vr.top + offY) / scale;
    // Pratinjau dicerminkan, foto yang dibaca tidak (supaya tulisan KTP tetap terbaca).
    if (mirror) sx = v.videoWidth - sx - sw;
    const c = document.createElement("canvas");
    c.width = Math.round(sw);
    c.height = Math.round(sh);
    c.getContext("2d")!.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    closeCamera();
    void process(c);
  }

  async function fromGallery(f: File | null | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setCamError("Pilih foto KTP (JPG atau PNG).");
    if (f.size > 8 * 1024 * 1024) return setCamError("Ukuran foto maksimal 8 MB.");
    setCamError(null);
    try {
      await process(await fileToCanvas(f));
    } catch {
      setCamError("Foto tidak bisa dibuka. Coba foto lain.");
    }
  }

  const input = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base outline-none focus:border-brand-600";

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">Foto KTP</p>
        <p className="text-xs text-muted">Data KTP akan terisi otomatis dari foto. Hanya bisa dilihat admin, foto dihapus 30 hari setelah villa disetujui.</p>
      </div>

      {!file ? (
        <button
          type="button"
          onClick={openCamera}
          className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-brand-600/40 bg-brand-50/40 px-4 py-6 text-center hover:border-brand-600"
        >
          <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-600 text-white">
            <Camera className="h-7 w-7" aria-hidden />
          </span>
          <span className="font-semibold">Ambil foto KTP</span>
          <span className="text-xs text-muted">Letakkan KTP di dalam bingkai, NIK dan data lain langsung terbaca</span>
        </button>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-line p-3">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob:)
            <img src={preview} alt="Foto KTP" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
          )}
          <div className="min-w-0 flex-1 text-sm">
            {reading !== null ? (
              <p className="flex items-center gap-2 font-semibold">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Membaca KTP… {Math.round(reading * 100)}%
              </p>
            ) : (
              <p className="flex items-center gap-1.5 font-semibold text-brand-700">
                <Check className="h-4 w-4" aria-hidden /> Foto KTP tersimpan
              </p>
            )}
          </div>
          <button type="button" onClick={openCamera} disabled={reading !== null} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-2 text-sm font-semibold disabled:opacity-50">
            <RotateCcw className="h-4 w-4" aria-hidden /> Foto ulang
          </button>
        </div>
      )}

      <button type="button" onClick={() => gallery.current?.click()} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline">
        <ImageUp className="h-4 w-4" aria-hidden /> Pilih foto KTP dari galeri
      </button>
      <input ref={gallery} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => { void fromGallery(e.target.files?.[0]); e.target.value = ""; }} />

      {camError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{camError}</p>}
      {note && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{note}</p>}

      {file && (
        <fieldset className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-2" disabled={reading !== null}>
          <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold">
            <ScanLine className="h-4 w-4" aria-hidden /> Data KTP
          </legend>
          {KTP_FIELDS.map((f) => (
            <label key={f.key} className={cn("block text-xs font-semibold text-muted", f.wide && "sm:col-span-2")}>
              {f.label}
              {(f.key === "nik" || f.key === "nama") && <span className="text-red-600"> *</span>}
              <input
                className={cn(input, "font-normal text-ink", f.key === "nik" && data.nik && data.nik.length !== 16 && "border-red-400")}
                value={data[f.key]}
                inputMode={f.numeric ? "numeric" : undefined}
                maxLength={f.key === "nik" ? 16 : 120}
                autoComplete="off"
                placeholder={reading !== null ? "Membaca…" : f.placeholder}
                onChange={(e) => onData({ ...data, [f.key]: f.numeric ? e.target.value.replace(/\D/g, "") : e.target.value.toUpperCase() })}
              />
            </label>
          ))}
        </fieldset>
      )}

      {camera && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="Ambil foto KTP">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="font-semibold">Ambil Foto KTP</p>
            <button type="button" onClick={closeCamera} aria-label="Tutup kamera" className="grid h-10 w-10 place-items-center rounded-full bg-white/10">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <video ref={video} playsInline muted className={cn("absolute inset-0 h-full w-full object-cover", mirror && "-scale-x-100")} />
            <div className="absolute inset-0 grid place-items-center p-5">
              <div
                ref={frame}
                className="relative w-full max-w-xl rounded-2xl border-[3px] border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
                style={{ aspectRatio: RATIO }}
              >
                {/* Panduan posisi: baris NIK di atas, pas foto di kanan. */}
                <div className="absolute left-[6%] top-[16%] flex w-[56%] items-center gap-2">
                  <span className="text-xs font-bold text-orange-300 sm:text-sm">NIK</span>
                  <span className="h-4 flex-1 rounded border-2 border-orange-300/90 sm:h-5" />
                </div>
                <div className="absolute right-[6%] top-[24%] h-[52%] w-[22%] rounded-lg border-2 border-orange-300/90" />
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-3 px-4 pb-8 pt-4">
            <p className="text-center text-sm text-white/80">Tempatkan KTP di dalam bingkai. Pastikan terang dan tidak silau.</p>
            <button type="button" onClick={capture} aria-label="Ambil foto" className="grid h-16 w-16 place-items-center rounded-full bg-orange-500 ring-4 ring-white/30 active:scale-95">
              <Camera className="h-7 w-7" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
