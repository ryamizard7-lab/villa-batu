"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/format";
import { setRequestStatus } from "../actions";

const OPTIONS = [["new", "Baru"], ["replied", "Dibalas"], ["deal", "Deal"], ["cancelled", "Batal"]] as const;

export function RequestStatus({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="shrink-0">
      <div className="grid grid-cols-4 rounded-full border border-line p-1 text-xs font-semibold" role="group" aria-label="Status permintaan">
        {OPTIONS.map(([v, l]) => (
          <button
            key={v}
            type="button"
            disabled={pending || v === status}
            aria-pressed={v === status}
            onClick={() => start(async () => setErr((await setRequestStatus(id, v)).error ?? null))}
            className={cn("min-h-10! rounded-full px-3", v === status ? (v === "deal" ? "bg-brand-600 text-white" : "bg-ink text-white") : "hover:bg-surface", pending && "opacity-60")}
          >
            {l}
          </button>
        ))}
      </div>
      {err && <p className="mt-1 text-xs text-red-600" role="alert">{err}</p>}
    </div>
  );
}
