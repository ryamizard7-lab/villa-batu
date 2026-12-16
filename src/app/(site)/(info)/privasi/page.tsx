import type { Metadata } from "next";
import { ProsePage, Section } from "@/components/prose-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: `Data apa yang disimpan ${siteConfig.name}, untuk apa, dan berapa lama.`,
  alternates: { canonical: "/privasi" },
};

export default function PrivasiPage() {
  return (
    <ProsePage title="Kebijakan Privasi" lead="Mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.">
      <p className="text-sm text-muted">Berlaku sejak 14 Desember 2026</p>
      <Section title="Data tamu">
        <ul className="list-outside list-disc pl-5 space-y-1">
          <li>Nama dan catatan di form booking <b>tidak kami simpan</b>. Keduanya hanya masuk ke pesan WhatsApp yang kamu kirim sendiri.</li>
          <li>Kami menyimpan tanggal, jumlah tamu, jenis perangkat, sumber kunjungan, dan ID acak, supaya owner bisa melihat permintaan dan statistik villanya.</li>
          <li>Alamat IP dipakai dalam bentuk kode acak untuk mencegah spam dan ulasan palsu.</li>
          <li>Ulasan menyimpan penilaian, isi ulasan, nama depan dan inisial. Nama yang kamu ketik lengkap tidak ditampilkan.</li>
          <li>Laporan menyimpan isi laporan, kontak, dan gambar bukti yang kamu kirim. Hanya admin yang bisa membukanya.</li>
        </ul>
      </Section>
      <Section title="Data akun dan owner">
        <ul className="list-outside list-disc pl-5 space-y-1">
          <li>Akun: nama, email, dan nomor WhatsApp bila diisi. Bila masuk dengan Google, kami menerima nama dan email dari Google.</li>
          <li>Pengajuan villa: foto KTP beserta data yang terbaca darinya (NIK, nama, tempat/tanggal lahir, alamat, dan kolom KTP lainnya), bukti kepemilikan atau surat kuasa, nama pemilik rekening, dan NIB bila diisi.</li>
          <li>Dokumen disimpan di tempat tertutup yang hanya bisa dibuka admin dengan tautan sementara.</li>
          <li>Foto KTP dihapus setelah 30 hari sejak villa disetujui.</li>
          <li>Yang tampil ke publik: data villa, foto, titik perkiraan, dan nama rekening yang sudah diperiksa. Alamat lengkap tidak ditampilkan. Nomor WhatsApp villa baru terbuka setelah tamu mengirim form booking.</li>
        </ul>
      </Section>
      <Section title="Untuk apa data dipakai">
        <p>Menampilkan villa, menghubungkan tamu dan owner, memeriksa owner, mencegah penipuan, menangani laporan, dan memperbaiki layanan. Kami tidak menjual data pribadi.</p>
      </Section>
      <Section title="Pihak yang membantu kami">
        <p>Data disimpan dan diproses lewat penyedia layanan server dan basis data (Supabase dan Vercel), peta (OpenFreeMap), serta Google untuk masuk akun. Sebagian server mereka bisa berada di luar Indonesia.</p>
      </Section>
      <Section title="Penyimpanan di browser">
        <p>Kami memakai cookie agar kamu tetap masuk, dan penyimpanan browser untuk favorit, isian formulir, dan ID acak statistik. Kamu bisa menghapusnya lewat pengaturan browser.</p>
      </Section>
      <Section title="Berapa lama disimpan">
        <p>Data akun dan villa disimpan selama akun dipakai. Daftar blokir disimpan sebagai kode acak, bukan data asli, untuk mencegah pelaku penipuan mendaftar lagi. Data lain dihapus bila sudah tidak diperlukan atau atas permintaanmu.</p>
      </Section>
      <Section title="Hak kamu">
        <p>Kamu bisa meminta salinan, perbaikan, atau penghapusan data, serta menarik persetujuan, lewat {siteConfig.contactEmail}. Kirim dari email akunmu supaya kami bisa memastikan itu kamu. Permintaan dijawab paling lambat 3 × 24 jam.</p>
      </Section>
    </ProsePage>
  );
}
