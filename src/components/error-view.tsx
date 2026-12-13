"use client";

import Link from "next/link";
import { useEffect } from "react";
import { siteConfig } from "@/config/site";

export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-extrabold">Halaman gagal dimuat</h1>
      <p className="text-muted">Mungkin koneksi sedang terputus. Coba muat lagi.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={retry} className="rounded-full bg-brand-600 px-6 py-3 font-semibold text-white">Coba lagi</button>
        <Link href="/" className="rounded-full border border-ink px-6 py-3 font-semibold">Ke beranda</Link>
      </div>
      <p className="text-sm text-muted">Masih bermasalah? Email {siteConfig.contactEmail}.</p>
    </div>
  );
}
