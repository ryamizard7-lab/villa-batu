import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Logo } from "./logo";

const groups = [
  {
    title: "Untuk turis",
    links: [
      ["/villa", "Cari villa"],
      ["/cara-kerja", "Cara kerja"],
      ["/bantuan", "Bantuan & tips aman"],
      ["/faq", "FAQ"],
    ],
  },
  {
    title: "Untuk owner",
    links: [
      ["/untuk-owner", "Info & paket"],
      ["/daftar-villa", "Daftarkan villa"],
      ["/owner", "Dashboard owner"],
    ],
  },
  {
    title: siteConfig.name,
    links: [
      ["/tentang", "Tentang kami"],
      ["/syarat", "Syarat & Ketentuan"],
      ["/privasi", "Kebijakan Privasi"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-muted">{siteConfig.description}</p>
        </div>
        {groups.map((g) => (
          <div key={g.title}>
            <h3 className="mb-3 text-sm font-bold">{g.title}</h3>
            <ul className="space-y-2 text-sm text-muted">
              {g.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-brand-700 hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">
        © {new Date().getFullYear()} {siteConfig.name} · Kota Batu, Jawa Timur · Transaksi sepenuhnya antara tamu dan owner.
      </div>
    </footer>
  );
}
