import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage, Section } from "@/components/prose-page";
import { ReportForm } from "@/components/report-form";
import { getVillaBySlug } from "@/lib/villas";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Bantuan & tips aman booking",
  description: `Cara aman booking villa lewat ${siteConfig.name}, apa yang dilakukan bila ada masalah, dan form laporan ke admin.`,
};

export default async function BantuanPage({ searchParams }: PageProps<"/bantuan">) {
  const sp = await searchParams;
  const slug = typeof sp.villa === "string" ? sp.villa : undefined;
  const villa = slug ? (await getVillaBySlug(slug))?.villa : undefined;

  return (
    <ProsePage title="Bantuan" lead="Panduan booking aman dan cara menghubungi admin bila ada masalah.">
      <Section title="Cara aman booking">
        <ul className="list-outside list-disc pl-5 space-y-1">
          <li>Pilih villa dengan badge <b>Owner Terverifikasi</b>.</li>
          <li>Transfer DP hanya ke rekening atas nama yang tertera di halaman villa.</li>
          <li>Minta foto atau video terbaru dan konfirmasi alamat lengkap sebelum transfer.</li>
          <li>Curigai owner yang meminta transfer ke nama lain atau mendesak lunas sebelum kamu melihat alamat lengkap.</li>
          <li>Simpan semua bukti chat dan bukti transfer.</li>
        </ul>
      </Section>
      <Section title="Owner tidak membalas atau villa tidak sesuai?">
        <p>
          Tunggu balasan owner maksimal 1 × 24 jam. Bila villa tidak sesuai foto, ada dugaan penipuan, atau terjadi
          sengketa DP, kirim laporan lewat form di bawah. Admin merespons paling lambat 1 × 24 jam.
        </p>
        <p>
          Penting: {siteConfig.name} adalah direktori dan <b>bukan pihak dalam transaksi</b>. Pembayaran sepenuhnya
          antara tamu dan owner. Kami membantu mediasi dan dapat menurunkan listing, tetapi tidak menanggung kerugian.
          Lihat <Link href="/syarat" className="underline">Syarat & Ketentuan</Link>.
        </p>
      </Section>
      <Section title="Laporkan listing atau kirim komplain" id="laporkan">
        <div className="rounded-card border border-line p-5">
          <ReportForm villaId={villa?.id} villaName={villa?.name} />
        </div>
      </Section>
      <Section title="Kontak admin">
        <p>
          WhatsApp admin:{" "}
          <a className="font-semibold text-brand-700 underline" href={`https://wa.me/${siteConfig.adminWhatsapp}`} target="_blank" rel="noopener">
            +{siteConfig.adminWhatsapp}
          </a>{" "}
          · Email: {siteConfig.contactEmail}
        </p>
      </Section>
    </ProsePage>
  );
}
