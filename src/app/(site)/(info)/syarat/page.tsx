import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage, Section } from "@/components/prose-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan",
  description: `Aturan memakai ${siteConfig.name} untuk tamu dan owner villa.`,
  alternates: { canonical: "/syarat" },
};

export default function SyaratPage() {
  const n = siteConfig.name;
  return (
    <ProsePage title="Syarat & Ketentuan" lead={`Dengan memakai ${n}, kamu setuju dengan aturan di bawah ini.`}>
      <p className="text-sm text-muted">Berlaku sejak 14 Desember 2026</p>
      <Section title="1. Peran kami">
        <p>{n} adalah direktori informasi villa di Kota Batu. Kami bukan agen perjalanan, bukan pemilik villa, dan bukan pihak dalam perjanjian sewa antara tamu dan owner.</p>
      </Section>
      <Section title="2. Pemesanan dan pembayaran">
        <ul className="list-outside list-disc pl-5 space-y-1">
          <li>Form booking hanya membuka WhatsApp owner dengan pesan yang sudah terisi. Pemesanan baru sah setelah disepakati tamu dan owner.</li>
          <li>Harga di halaman villa adalah perkiraan dari data owner. Harga akhir, DP, dan aturan pembatalan ditentukan owner.</li>
          <li>Tidak ada pembayaran di {n}. Kami tidak pernah meminta tamu mentransfer uang untuk booking.</li>
          <li>Bila halaman villa menampilkan nama rekening, transfer hanya ke rekening atas nama itu.</li>
        </ul>
      </Section>
      <Section title="3. Tanggung jawab tamu">
        <p>Tamu memeriksa alamat, fasilitas, aturan villa, dan ketentuan pembatalan sebelum membayar, serta menaati aturan villa selama menginap.</p>
      </Section>
      <Section title="4. Tanggung jawab owner dan pengelola">
        <ul className="list-outside list-disc pl-5 space-y-1">
          <li>Memberi data, foto, dan harga yang benar, serta berhak menyewakan villa tersebut.</li>
          <li>Pengelola wajib punya surat kuasa dari pemilik.</li>
          <li>Menjaga kalender tetap sesuai keadaan sebenarnya.</li>
          <li>Memenuhi kewajiban izin usaha dan pajak yang berlaku. NIB tidak wajib diisi untuk mendaftar di {n}.</li>
          <li>Menerima pembayaran hanya ke rekening atas nama yang sudah diperiksa.</li>
        </ul>
      </Section>
      <Section title="5. Verifikasi">
        <p>Tanda &ldquo;Owner Terverifikasi&rdquo; berarti tim kami sudah memeriksa identitas, bukti kepemilikan atau surat kuasa, dan lokasi pada saat villa disetujui. Tanda ini bukan jaminan atas mutu villa atau hasil transaksi.</p>
      </Section>
      <Section title="6. Langganan owner">
        <p>Owner mendapat masa coba gratis setelah villa disetujui. Setelah itu villa tampil selama langganan aktif. Biaya langganan dibayar lewat transfer ke admin. Villa berhenti tampil saat langganan habis, dan datanya tetap bisa dibuka owner.</p>
      </Section>
      <Section title="7. Ulasan dan laporan">
        <p>Ulasan hanya bisa ditulis tamu yang menerima link dari owner. Ulasan atau laporan palsu, berisi hinaan, atau membuka data pribadi orang lain dapat disembunyikan. Owner boleh membalas satu kali dan tidak bisa menghapus ulasan.</p>
      </Section>
      <Section title="8. Penurunan villa dan pemblokiran">
        <p>Kami dapat menurunkan villa atau memblokir akun bila datanya tidak benar, ada indikasi penipuan, atau aturan ini dilanggar. Owner bisa meminta penjelasan lewat admin.</p>
      </Section>
      <Section title="9. Batas tanggung jawab">
        <p>Kami membantu mediasi bila ada masalah, tetapi kerugian dari transaksi antara tamu dan owner menjadi tanggung jawab para pihak, sejauh diizinkan hukum yang berlaku. Layanan dapat terganggu sewaktu-waktu karena pemeliharaan atau gangguan teknis.</p>
      </Section>
      <Section title="10. Perubahan dan hukum yang berlaku">
        <p>Aturan ini dapat berubah, dan tanggal berlakunya ditulis di atas. Aturan ini tunduk pada hukum Republik Indonesia. Masalah diselesaikan lewat musyawarah terlebih dulu.</p>
      </Section>
      <Section title="Pertanyaan">
        <p>Hubungi {siteConfig.contactEmail} atau buka halaman <Link href="/bantuan" className="underline">Bantuan</Link>.</p>
      </Section>
    </ProsePage>
  );
}
