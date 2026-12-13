"use client";

import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { MAX_CUSTOM_FACILITIES, cleanFacility } from "@/lib/custom-facilities";

/** Owner menulis fasilitas sendiri; muncul sebagai item tercentang yang bisa dihapus. */
export function CustomFacilities({
  items,
  onChange,
  standard,
  onStandard,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  standard: { id: number; name: string }[];
  /** Dipanggil bila yang ditulis ternyata sudah ada di daftar baku. */
  onStandard: (id: number) => void;
}) {
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);

  function add() {
    if (!draft.trim()) return;
    const c = cleanFacility(draft);
    if ("error" in c) return setNote({ text: c.error, error: true });
    const same = (n: string) => n.toLowerCase() === c.name.toLowerCase();
    const std = standard.find((f) => same(f.name));
    if (std) {
      onStandard(std.id);
      setNote({ text: `"${std.name}" sudah ada di daftar, langsung dicentang.` });
    } else if (items.some(same)) {
      setNote({ text: `"${c.name}" sudah ditambahkan.` });
    } else if (items.length >= MAX_CUSTOM_FACILITIES) {
      return setNote({ text: `Maksimal ${MAX_CUSTOM_FACILITIES} fasilitas tambahan.`, error: true });
    } else {
      onChange([...items, c.name]);
      setNote(null);
    }
    setDraft("");
  }

  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="text-sm font-semibold" id="fasilitas-lain">Fasilitas lain</p>
      <p className="text-xs text-muted">Tidak ada di daftar? Tulis sendiri, misalnya Musala, Billiard, atau Api unggun.</p>
      {items.length > 0 && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((name) => (
            <li key={name.toLowerCase()} className="flex min-w-0 items-center gap-2 text-sm">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-[3px] bg-brand-600 text-white">
                <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
              </span>
              <span className="min-w-0 break-words">{name}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x !== name))}
                aria-label={`Hapus ${name}`}
                className="grid h-8 min-h-0! w-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-red-50 hover:text-red-600"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex max-w-md gap-2">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setNote(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // Enter menambah fasilitas, bukan menyimpan form
            add();
          }}
          onBlur={add} // teks yang belum ditekan "Tambah" tetap ikut tersimpan
          maxLength={40}
          enterKeyHint="done"
          placeholder="Tambah fasilitas"
          aria-labelledby="fasilitas-lain"
          className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2.5 text-base outline-none focus:border-brand-600"
        />
        <button
          type="button"
          onClick={add}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-brand-600 px-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
        >
          <Plus className="h-4 w-4" aria-hidden /> Tambah
        </button>
      </div>
      <p className={`mt-1.5 text-xs ${note?.error ? "text-red-600" : "text-muted"}`} role="status">{note?.text}</p>
    </div>
  );
}
