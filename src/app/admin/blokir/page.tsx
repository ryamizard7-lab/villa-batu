import { Card } from "@/components/dash-shell";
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
      <PageTitle sub="Pelaku penipuan tidak bisa mendaftar lagi (FR-14). Nilai disimpan sebagai hash, bukan teks asli.">Daftar blokir</PageTitle>
      <Flash pesan={pesan} />
      <Card title="Tambah">
        <form action={addBlock} className="flex flex-wrap gap-2">
          <select name="type" className={input}>{Object.entries(TYPE).filter(([k]) => k !== "bank_account").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input name="value" required placeholder="Nilai" className={input} />
          <input name="reason" placeholder="Alasan" className={`${input} min-w-48 flex-1`} />
          <button className={btn}>Blokir</button>
        </form>
      </Card>
      <Card title={`Terblokir (${(data ?? []).length})`}>
        <ul className="divide-y divide-line text-sm">
          {(data ?? []).map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-2 py-2">
              <span><b>{TYPE[b.type]}</b> · {b.reason ?? "tanpa alasan"} · {fmtTs(b.created_at)}</span>
              <form action={removeBlock.bind(null, b.id)}><button className="text-xs text-red-700 underline">Hapus</button></form>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
