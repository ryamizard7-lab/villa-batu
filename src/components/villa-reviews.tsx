import { MessageSquareText, Star } from "lucide-react";
import type { VillaReview } from "@/lib/types";

const monthYear = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

function Item({ r }: { r: VillaReview }) {
  return (
    <li className="rounded-card border border-line p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold">{r.display_name}</p>
          <p className="text-xs text-muted">Pernah menginap, {monthYear(r.stay_date)}</p>
        </div>
        <p className="flex shrink-0 items-center gap-1 text-sm font-bold" aria-label={`${r.rating} dari 5 bintang`}><Star className="h-4 w-4 fill-ink" aria-hidden /> {r.rating}</p>
      </div>
      {r.body && <p className="mt-2 whitespace-pre-line text-sm">{r.body}</p>}
      {r.owner_reply && (
        <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
          <p className="font-semibold">Balasan owner</p>
          <p className="whitespace-pre-line">{r.owner_reply}</p>
        </div>
      )}
    </li>
  );
}

export function VillaReviews({ reviews, avg, count }: { reviews: VillaReview[]; avg: number | null; count: number }) {
  if (!reviews.length)
    return (
      <div className="flex flex-col items-center rounded-card border border-dashed border-line px-6 py-10 text-center">
        <MessageSquareText className="mb-3 h-10 w-10 text-brand-600" />
        <p className="text-lg font-bold">Belum ada ulasan</p>
        <p className="mt-1 max-w-sm text-sm text-muted">Hanya tamu yang pernah menginap yang bisa mengulas, lewat link dari owner.</p>
      </div>
    );
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-lg font-bold"><Star className="h-5 w-5 fill-ink" aria-hidden /> {Number(avg).toFixed(1)} <span className="text-sm font-normal text-muted">dari {count} ulasan</span></p>
      <ul className="space-y-3">{reviews.slice(0, 5).map((r) => <Item key={r.id} r={r} />)}</ul>
      {reviews.length > 5 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand-700 underline">Lihat {reviews.length - 5} ulasan lainnya</summary>
          <ul className="mt-3 space-y-3">{reviews.slice(5).map((r) => <Item key={r.id} r={r} />)}</ul>
        </details>
      )}
    </div>
  );
}
