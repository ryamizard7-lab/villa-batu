"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Heart, X } from "lucide-react";
import { SocialLogin } from "./social-login";

/** Pop-up ajakan masuk. Bisa ditutup dengan tombol silang, klik di luar, atau tombol Esc. */
export function LoginPrompt({ reason, onClose }: { reason: string; onClose: () => void }) {
  const path = usePathname();
  // Tanggal & filter yang sudah dipilih ikut dibawa pulang setelah masuk.
  const here = (path || "/") + (typeof window === "undefined" ? "" : window.location.search);
  const next = encodeURIComponent(here);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-prompt-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-[sheet-up_.25s_ease-out] rounded-t-3xl bg-white p-6 pb-8 shadow-float sm:rounded-3xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-50">
            <Heart className="h-6 w-6 text-brand-600" />
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface" aria-label="Tutup, nanti saja">
            <X className="h-5 w-5" />
          </button>
        </div>
        <h2 id="login-prompt-title" className="text-xl font-extrabold">Masuk ke akunmu</h2>
        <p className="mb-5 mt-1 text-sm text-muted">{reason}</p>
        <SocialLogin next={here} />
        <div className="my-4 flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-line" /> atau <span className="h-px flex-1 bg-line" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link href={`/masuk?next=${next}`} className="rounded-full bg-brand-600 py-3 text-center font-semibold text-white hover:bg-brand-700">
            Masuk pakai email
          </Link>
          <Link href={`/daftar?next=${next}`} className="rounded-full border border-ink py-3 text-center font-semibold hover:bg-surface">
            Buat akun
          </Link>
        </div>
        <button type="button" onClick={onClose} className="mt-4 w-full text-center text-sm font-semibold text-muted underline">
          Nanti saja
        </button>
      </div>
    </div>
  );
}
