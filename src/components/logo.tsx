import Link from "next/link";
import { siteConfig } from "@/config/site";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2 font-extrabold tracking-tight text-brand-700 ${className}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect width="32" height="32" rx="9" className="fill-brand-600" />
        <path d="M6 22 L13 11 L17 17 L20 13 L26 22 Z" className="fill-white" />
        <circle cx="23" cy="9" r="2.6" className="fill-accent-400" />
      </svg>
      <span className="text-xl">{siteConfig.name}</span>
    </Link>
  );
}
