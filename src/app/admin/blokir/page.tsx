import { Card } from "@/components/dash-shell";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmButton } from "@/components/confirm-button";
import { requireAdmin } from "@/lib/auth";
import { addBlock, removeBlock } from "../actions";
import { btn, fmtTs, Flash, input, PageTitle } from "../ui";

export const metadata = { title: "Daftar blokir" };

const TYPE: Record<string, string> = { nik: "NIK", wa: "Nomor WA", email: "Email", bank_account: "No. rekening" };

export default async function Blocklist({ searchParams }: PageProps<"/admin/blokir">) {
  const { supabase } = await requireAdmin();
  const { pesan } = await searchParams;
  const { data } = await supabase.from("blocklist").select("id, type, reason, created_at").order("created_at", { ascending: false });
  return (
    <div className="space-y-5">
      <PageTitle sub="Pelaku penipuan tidak bisa mendaftar lagi. Nilai disimpan sebagai hash, bukan teks asli.">Daftar blokir</PageTitle>
      <Flash pesan={pesan} />
      <Card title="Tambah">
        <form action={addBlock} className="flex flex-wrap gap-2">
          <select name="type" aria-label="Jenis" className={input}>{Object.entries(TYPE).filter(([k]) => k !== "bank_account").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input name="value" required placeholder="NIK, nomor WA, atau email" aria-label="Nilai yang diblokir" className={input} />
          <input name="reason" placeholder="Alasan" aria-label="Alasan" className={`${input} min-w-48 flex-1`} />
          <SubmitButton className={btn}>Blokir</SubmitButton>
        </form>
      </Card>
      <Card title={`Terblokir (${(data ?? []).length})`}>
        {(data ?? []).length === 0 && <p className="text-sm text-muted">Belum ada yang diblokir.</p>}
        <ul className="divide-y divide-line text-sm">
          {(data ?? []).map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-2 py-2">
              <span><b>{TYPE[b.type]}</b> · {b.reason ?? "tanpa alasan"} · {fmtTs(b.created_at)}</span>
              <form action={removeBlock.bind(null, b.id)}><ConfirmButton message="Buka blokir ini? Orangnya bisa mengajukan villa lagi." className="px-2 text-xs text-red-700 underline">Hapus</ConfirmButton></form>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
