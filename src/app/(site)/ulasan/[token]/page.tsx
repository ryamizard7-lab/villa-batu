import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateID } from "@/lib/format";
import { ReviewForm } from "./review-form";

// no-referrer: link rahasia tidak ikut terkirim ke situs lain.
export const metadata: Metadata = { title: "Tulis ulasan", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Invite = { state: "open" | "used" | "expired" | "invalid"; villa?: string; slug?: string; stay_date?: string };

const CLOSED = {
  used: ["Ulasan sudah dikirim", "Link ini hanya bisa dipakai sekali. Terima kasih sudah berbagi!"],
  expired: ["Link sudah kedaluwarsa", "Link ulasan berlaku 30 hari. Minta link baru ke owner villa bila masih ingin mengulas."],
  invalid: ["Link tidak ditemukan", "Periksa lagi link dari owner villa, mungkin terpotong saat disalin."],
} as const;

export default async function ReviewPage({ params }: PageProps<"/ulasan/[token]">) {
  const { token } = await params;
  const { data } = await (await createClient()).rpc("review_invite", { p_token: token });
  const inv = (data ?? { state: "invalid" }) as Invite;

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-14">
      {inv.state === "open" ? (
        <>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Bagaimana menginap di {inv.villa}?</h1>
          <p className="mb-6 mt-2 text-muted">Menginap {formatDateID(inv.stay_date!)}. Ulasanmu membantu tamu lain memilih villa.</p>
          <ReviewForm token={token} />
        </>
      ) : (
        <div className="text-center">
          <h1 className="text-2xl font-extrabold tracking-tight">{CLOSED[inv.state][0]}</h1>
          <p className="mt-2 text-muted">{CLOSED[inv.state][1]}</p>
          <Link href={inv.slug ? `/villa/${inv.slug}` : "/"} className="mt-6 inline-block rounded-full bg-brand-600 px-6 py-3 font-semibold text-white">
            {inv.slug ? "Lihat villa" : "Ke beranda"}
          </Link>
        </div>
      )}
    </div>
  );
}
