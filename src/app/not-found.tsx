import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <h1 className="text-3xl font-extrabold">Halaman tidak ditemukan</h1>
      <p className="text-muted">Villa ini mungkin sudah tidak tayang, atau tautannya salah.</p>
      <Link href="/villa" className="rounded-full bg-brand-600 px-6 py-3 font-semibold text-white">
        Cari villa lain
      </Link>
    </div>
  );
}
