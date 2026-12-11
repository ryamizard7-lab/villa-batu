import { BadgeCheck, Camera, ClipboardList, FileCheck2, UserPlus } from "lucide-react";

export const REGISTRATION_STEPS = [
  { icon: UserPlus, title: "Buat akun", body: "Daftar pakai email, Google, atau Facebook. Gratis, 1 menit." },
  { icon: ClipboardList, title: "Isi data villa", body: "Nama, lokasi, harga, kapasitas, fasilitas, dan nomor WhatsApp. Ada panduan langkah demi langkah." },
  { icon: FileCheck2, title: "Unggah dokumen", body: "Foto KTP, selfie dengan KTP, dan bukti kepemilikan atau izin kelola. Hanya admin yang bisa melihat." },
  { icon: Camera, title: "Tambah foto villa", body: "Unggah foto terbaik dari HP. Sesuai paket, maksimal 10–30 foto." },
  { icon: BadgeCheck, title: "Dicek admin & tayang", body: "Admin memeriksa dokumen dan lokasi (1–2 hari kerja). Setelah ACC, villa tayang dan trial gratis dimulai." },
] as const;

export function RegistrationSteps({ compact = false }: { compact?: boolean }) {
  return (
    <ol className={compact ? "space-y-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-5"}>
      {REGISTRATION_STEPS.map((s, i) => (
        <li key={s.title} className={compact ? "flex gap-3" : "relative rounded-2xl border border-line p-4"}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
          <div className={compact ? "" : "mt-3"}>
            <p className="flex items-center gap-1.5 font-bold">
              <s.icon className="h-4 w-4 text-brand-600" aria-hidden /> {s.title}
            </p>
            <p className="text-sm text-muted">{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
