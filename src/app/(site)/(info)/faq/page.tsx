import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { ProsePage } from "@/components/prose-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "FAQ" };

const faqs = [
  ["Apakah saya perlu membuat akun untuk booking?", "Tidak. Pilih villa, isi form singkat, lalu WhatsApp owner terbuka dengan pesan yang sudah terisi."],
  [`Apakah ${siteConfig.name} mengambil komisi?`, "Tidak. Harga yang tampil adalah harga dari owner. Owner membayar langganan bulanan untuk tampil."],
  ["Bagaimana cara membayar villa?", `Pembayaran langsung ke owner di luar ${siteConfig.name}. Bila halaman villa menampilkan nama rekening, transfer hanya ke rekening atas nama itu.`],
  ["Apa arti badge Owner Terverifikasi?", "Tim kami sudah mengecek identitas owner, bukti kepemilikan atau hak kelola, dan kecocokan lokasi villa."],
  ["Kenapa tanggal tertentu tidak bisa dipilih?", "Tanggal itu sudah terisi menurut kalender owner. Coba tanggal lain atau villa lain."],
  ["Harga di halaman villa sudah final?", "Itu perkiraan dari harga dasar dan harga khusus. Harga final dikonfirmasi owner lewat WhatsApp."],
  ["Siapa yang bisa menulis ulasan?", "Hanya tamu yang menerima link ulasan dari owner setelah menginap. Satu link untuk satu ulasan, dan owner tidak bisa menghapus ulasan."],
  ["Di mana alamat lengkap villa?", "Peta menampilkan titik perkiraan. Alamat lengkap diberikan owner lewat WhatsApp saat booking."],
  ["Saya punya villa, apa syarat mendaftar?", "KTP, selfie dengan KTP, bukti kepemilikan atau surat kuasa, titik lokasi, dan minimal 3 foto villa. NIB tidak wajib."],
  ["Bagaimana bila ada masalah dengan owner?", "Kirim laporan lewat halaman Bantuan. Admin merespons maksimal 1 × 24 jam."],
];

export default function FaqPage() {
  return (
    <ProsePage title="Pertanyaan yang sering diajukan">
      <div className="divide-y divide-line rounded-card border border-line">
        {faqs.map(([q, a]) => (
          <details key={q} className="group p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
              {q} <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="mt-2 text-muted">{a}</p>
          </details>
        ))}
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
          }),
        }}
      />
    </ProsePage>
  );
}
