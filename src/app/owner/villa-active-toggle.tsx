"use client";

import { useState, useTransition } from "react";
import { setVillaActive } from "./actions";

export function VillaActiveToggle({ villaId, active }: { villaId: string; active: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="text-right">
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (active && !confirm("Nonaktifkan villa? Villa tidak akan tampil di publik sampai diaktifkan lagi.")) return;
        start(async () => {
          const r = await setVillaActive(villaId, !active);
          setErr("error" in r ? (r.error ?? null) : null);
        });
      }}
      className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:bg-surface disabled:opacity-50"
    >
      {active ? "Nonaktifkan" : "Aktifkan"}
    </button>
    {err && <p className="mt-1 text-xs text-red-600" role="alert">{err}</p>}
    </div>
  );
}
