import Link from "next/link";
import { siteConfig } from "@/config/site";

/** Tanda logo "Atap di Lereng Berkabut": garis atap = puncak Panderman & Arjuno, jendela hangat, dua garis kabut. */
export function LogoMark({ className = "h-8 w-8", inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="2 10 60 50" className={className} aria-hidden>
      <polyline
        points="6,40 20,25 28,32 40,15 58,40"
        fill="none"
        stroke={inverted ? "#ffffff" : "#1a7f4f"}
        strokeWidth="5.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <rect x="36.5" y="26" width="7" height="7" rx="1.5" fill="#f2b544" />
      <path d="M10 48h30M22 56h32" stroke={inverted ? "#bfe6d1" : "#9fd3b8"} strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

/** Nama brand dengan "batu" ditebalkan, mis. infovilla + batu. */
export function Wordmark({ className = "" }: { className?: string }) {
  const name = siteConfig.name;
  const cut = name.toLowerCase().endsWith("batu") ? name.length - 4 : name.length;
  return (
    <span className={`tracking-tight ${className}`}>
      <span className="font-semibold text-[#0f5132]">{name.slice(0, cut)}</span>
      <span className="font-extrabold text-brand-700">{name.slice(cut)}</span>
    </span>
  );
}

export function Logo({ className = "", collapse = false }: { className?: string; collapse?: boolean }) {
  return (
    <Link href="/" className={`flex items-center gap-1.5 ${className}`} aria-label={`${siteConfig.name}, ke beranda`}>
      <LogoMark className="h-9 w-10" />
      <Wordmark className={collapse ? "hidden text-xl sm:inline" : "text-xl"} />
    </Link>
  );
}
