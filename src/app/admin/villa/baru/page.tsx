import { Card } from "@/components/dash-shell";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";
import { siteConfig } from "@/config/site";
import { createVillaForOwner } from "../../actions";
import { ModeFields } from "./mode-fields";
import { btn, Flash, PageTitle } from "../../ui";

export const metadata = { title: "Buat villa atas nama owner" };

const field = "mt-1 w-full rounded-xl border border-line px-3 py-2.5 text-base font-normal outline-none focus:border-brand-600";

export default async function NewVilla({ searchParams }: PageProps<"/admin/villa/baru">) {
  await requireAdmin();
  const { pesan } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle sub="Onboarding concierge: owner cukup daftar akun, admin yang mengisi data villa. Setelah dibuat, lanjut isi foto & detail, lalu ACC.">
        Buat villa atas nama owner
      </PageTitle>
      <Flash pesan={pesan} />
      <Card>
        <form action={createVillaForOwner} className="space-y-4">
          <label className="block text-sm font-semibold">Email akun owner<input name="email" type="email" required className={field} placeholder="owner@email.com" /></label>
          <label className="block text-sm font-semibold">Nama villa<input name="name" required maxLength={80} className={field} /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">Area
              <select name="area" className={field}>{siteConfig.areas.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select>
            </label>
            <label className="block text-sm font-semibold">Hubungan
              <select name="relation" className={field}><option value="owner">Pemilik</option><option value="manager">Pengelola</option></select>
            </label>
            <label className="block text-sm font-semibold">Kapasitas (orang)<input name="capacity" type="number" min={1} required className={field} /></label>
            <label className="block text-sm font-semibold">Nama pemilik rekening<input name="bank_account_name" maxLength={80} className={field} /></label>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Cara sewa & harga</p>
            <ModeFields />
          </div>
          <label className="block text-sm font-semibold">Nomor WA tujuan booking<input name="wa_number" required inputMode="tel" className={field} placeholder="081234567890" /></label>
          <SubmitButton className={btn}>Buat & lanjut isi detail</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
