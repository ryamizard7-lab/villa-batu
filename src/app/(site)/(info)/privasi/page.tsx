import type { Metadata } from "next";
import { ProsePage, Section } from "@/components/prose-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Kebijakan Privasi" };

export default function PrivasiPage() {
  return (
    <ProsePage title="Kebijakan Privasi" lead="Mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi." draft>
      <Section title="Data turis">
        <p>
          Nama dan catatan yang kamu isi di form booking <b>tidak kami simpan</b>; keduanya hanya masuk ke pesan
          WhatsApp yang kamu kirim sendiri. Kami mencatat statistik anonim (tanggal yang dipilih, jumlah tamu, jenis
          perangkat, sumber kunjungan) dengan ID acak yang tidak terhubung ke identitasmu.
        </p>
      </Section>
      <Section title="Data owner">
        <p>
          Untuk verifikasi kami meminta KTP, selfie dengan KTP, bukti kepemilikan atau hak kelola, dan foto verifikasi.
          Dokumen disimpan di penyimpanan privat yang hanya bisa dibuka admin dengan tautan sementara. Foto KTP dan
          selfie dihapus 30 hari setelah villa disetujui; hasil pengecekan tetap tercatat.
        </p>
      </Section>
      <Section title="Hak kamu">
        <p>
          Kamu bisa meminta salinan atau penghapusan data dengan menghubungi {siteConfig.contactEmail}. Permintaan
          dilayani paling lambat 14 hari.
        </p>
      </Section>
    </ProsePage>
  );
}
