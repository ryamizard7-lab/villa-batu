import type { Metadata } from "next";
import { ProsePage, Section } from "@/components/prose-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Tentang kami" };

export default function TentangPage() {
  return (
    <ProsePage title={`Tentang ${siteConfig.name}`} lead="Direktori villa khusus Kota Batu, tanpa agen dan tanpa komisi." draft>
      <Section title="Kenapa kami ada">
        <p>
          Turis yang mencari villa di Batu sering harus memilih antara harga OTA yang sudah ditambah komisi, atau
          makelar yang harganya tidak transparan. Owner villa juga kehilangan sebagian margin ke perantara.
        </p>
        <p>
          {siteConfig.name} mempertemukan keduanya secara langsung: foto dan harga dari owner, owner yang sudah dicek
          tim, dan percakapan langsung lewat WhatsApp.
        </p>
      </Section>
      <Section title="Fokus lokal">
        <p>Kami hanya melayani tiga kecamatan Kota Batu: Batu, Bumiaji, dan Junrejo.</p>
      </Section>
    </ProsePage>
  );
}
