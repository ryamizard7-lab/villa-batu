"use client";

import { useState, useTransition } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resubmitVilla } from "../../actions";

export function ResubmitButton({ villaId }: { villaId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm("Ajukan ulang villa ini ke admin? Pastikan perbaikannya sudah disimpan.")) return;
          start(async () => setMsg(await resubmitVilla(villaId)));
        }}
        className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />} Ajukan ulang
      </button>
      {msg && <span className="text-sm" role="status">{msg}</span>}
    </span>
  );
}

const MIME: Record<string, string> = { pdf: "application/pdf", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif" };

/** Unggah dokumen pengganti setelah pengajuan ditolak. */
export function DocumentUpload({ villaId, userId, relation }: { villaId: string; userId: string; relation: string }) {
  const types: [string, string][] = [
    ["ktp", "KTP"],
    ["selfie_ktp", "Selfie + KTP"],
    relation === "manager" ? ["power_of_attorney", "Surat kuasa"] : ["ownership", "Bukti kepemilikan"],
  ];
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function upload(type: string, label: string, f: File) {
    if (f.size > 8 * 1024 * 1024) return setMsg("Ukuran file maksimal 8 MB.");
    setBusy(type);
    setMsg(null);
    const sb = createClient();
    const ext = (f.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${userId}/${type}-${crypto.randomUUID()}.${ext}`;
    const up = await sb.storage.from("verification-docs").upload(path, f, { contentType: f.type || MIME[ext] || "image/jpeg" });
    const row = up.error ? up : await sb.from("verification_documents").insert({ user_id: userId, villa_id: villaId, type, storage_path: path });
    setMsg(row.error ? `${label} gagal diunggah. Pakai JPG, PNG, atau PDF.` : `${label} baru terunggah.`);
    setBusy(null);
  }

  return (
    <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
      {types.map(([t, l]) => (
        <label key={t} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface has-focus-visible:ring-2 has-focus-visible:ring-brand-600">
          {busy === t ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />} Ganti {l}
          <input
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            disabled={!!busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) upload(t, l, f);
            }}
          />
        </label>
      ))}
      {msg && <span className="text-sm" role="status">{msg}</span>}
    </div>
  );
}
