"use client";

import { useState, useTransition } from "react";
import { cancelChanges } from "./actions";

/** Owner berubah pikiran sebelum admin memutuskan. */
export function CancelChange({ villaId }: { villaId: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="mt-2 flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => confirm("Batalkan semua usulan yang belum diputuskan admin? Data lama tetap dipakai.") && start(async () => setErr(await cancelChanges(villaId)))}
        className="rounded-full border border-accent-700/30 bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:opacity-60"
      >
        Batalkan usulan
      </button>
      {err && <span className="text-red-700" role="alert">{err}</span>}
    </span>
  );
}
