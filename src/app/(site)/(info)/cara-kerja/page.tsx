import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = { title: "Cara kerja" };

const steps = [
  ["Cari villa", "Filter area, harga, jumlah orang, dan tanggal. Hanya villa yang kosong yang tampil."],
  ["Cek detail", "Lihat foto, fasilitas, aturan, lokasi, dan badge Owner Terverifikasi."],
  ["Pilih tanggal", "Tanggal yang sudah terisi tidak bisa dipilih. Perkiraan harga muncul otomatis."],
  ["Kirim via WhatsApp", "Isi nama dan jumlah tamu, lalu WhatsApp owner terbuka dengan pesan siap kirim."],
  ["Bayar langsung ke owner", "Konfirmasi dan bayar langsung ke owner. Transfer hanya ke rekening atas nama yang terverifikasi."],
];

export default function CaraKerjaPage() {
  return (
    <ProsePage title="Cara kerja" lead="Lima langkah dari cari villa sampai chat dengan owner.">
      <ol className="space-y-4">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4 rounded-card border border-line p-5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
            <div>
              <p className="font-bold">{t}</p>
              <p className="text-muted">{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <Link href="/villa" className="inline-block rounded-full bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700">
        Mulai cari villa
      </Link>
    </ProsePage>
  );
}
