"use client";

import { useTransition } from "react";
import { setVillaActive } from "./actions";

export function VillaActiveToggle({ villaId, active }: { villaId: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (active && !confirm("Nonaktifkan villa? Villa tidak akan tampil di publik sampai diaktifkan lagi.")) return;
        start(async () => {
          await setVillaActive(villaId, !active);
        });
      }}
      className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:bg-surface disabled:opacity-50"
    >
      {active ? "Nonaktifkan" : "Aktifkan"}
    </button>
  );
}
