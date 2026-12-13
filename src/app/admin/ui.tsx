import { cn } from "@/lib/format";

/** Pesan yang berarti aksinya tidak jadi; ditampilkan merah supaya tidak terbaca sebagai berhasil. */
const FAILED = /gagal|belum bisa|belum pernah|belum terdaftar|tidak |wajib|^isi |^sudah ada|sudah (penuh|dihapus|diputuskan)/i;

export function Flash({ pesan }: { pesan?: string | string[] }) {
  if (!pesan || Array.isArray(pesan)) return null;
  const bad = FAILED.test(pesan);
  return (
    <p className={cn("mb-4 rounded-xl px-4 py-3 text-sm font-semibold", bad ? "bg-red-50 text-red-700" : "bg-brand-50 text-brand-800")} role={bad ? "alert" : "status"}>
      {pesan}
    </p>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-extrabold">{children}</h1>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}

const TONE: Record<string, string> = {
  published: "bg-brand-50 text-brand-800",
  active: "bg-brand-50 text-brand-800",
  done: "bg-brand-50 text-brand-800",
  trial: "bg-accent-50 text-accent-700",
  submitted: "bg-accent-50 text-accent-700",
  under_review: "bg-accent-50 text-accent-700",
  in_progress: "bg-accent-50 text-accent-700",
  new: "bg-red-50 text-red-700",
  rejected: "bg-red-50 text-red-700",
  expired: "bg-red-50 text-red-700",
};
const LABEL: Record<string, string> = {
  published: "Tayang",
  submitted: "Diajukan",
  rejected: "Ditolak/diturunkan",
  inactive: "Nonaktif",
  under_review: "Ditinjau",
  pending: "Menunggu",
  trial: "Trial",
  active: "Aktif",
  expired: "Habis",
  new: "Baru",
  in_progress: "Diproses",
  done: "Selesai",
  flagged: "Perlu dicek",
  hidden: "Disembunyikan",
};

export const statusLabel = (s: string) => LABEL[s] ?? s;

export function Badge({ s }: { s: string }) {
  return <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", TONE[s] ?? "bg-surface text-muted")}>{LABEL[s] ?? s}</span>;
}

export const fmtTs = (ts: string | null) =>
  ts ? new Date(ts).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "—";

export const input = "rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-brand-600";
export const btn = "rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost = "rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-surface";
export const btnDanger = "rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50";
