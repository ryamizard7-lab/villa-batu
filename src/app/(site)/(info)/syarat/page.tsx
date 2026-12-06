import type { Metadata } from "next";
import { ProsePage, Section } from "@/components/prose-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Syarat & Ketentuan" };

export default function SyaratPage() {
  return (
    <ProsePage title="Syarat & Ketentuan" draft>
      <Section title="1. Peran kami">
        <p>
          {siteConfig.name} adalah direktori informasi villa di Kota Batu. Kami bukan agen perjalanan, bukan pemilik
          villa, dan bukan pihak dalam transaksi sewa.
        </p>
      </Section>
      <Section title="2. Transaksi">
        <p>
          Seluruh transaksi dan pembayaran terjadi langsung antara tamu dan owner. {siteConfig.name} membantu mediasi
          bila ada komplain dan dapat menurunkan listing, tetapi tidak menanggung kerugian yang timbul dari transaksi.
        </p>
      </Section>
      <Section title="3. Kewajiban owner">
        <p>
          Owner wajib memberikan data yang benar, menjaga kalender tetap diperbarui, dan hanya menerima pembayaran ke
          rekening atas nama yang sudah diverifikasi. Pelanggaran dapat berujung pada penurunan listing dan pemblokiran.
        </p>
      </Section>
      <Section title="4. Ulasan dan laporan">
        <p>Laporan palsu atau ulasan yang direkayasa akan ditolak dan pelakunya dapat diblokir.</p>
      </Section>
    </ProsePage>
  );
}
