"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/format";

export type SectionTab = { id: string; label: string };

/** Tab navigasi yang menempel di bawah header, menyorot bagian yang sedang dibaca. */
export function SectionTabs({ tabs }: { tabs: SectionTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);

  useEffect(() => {
    const els = tabs.map((t) => document.getElementById(t.id)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-130px 0px -60% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [tabs]);

  return (
    <nav className="sticky top-[65px] z-30 -mx-4 mt-6 border-b border-line bg-white/95 px-4 backdrop-blur sm:-mx-6 sm:px-6" aria-label="Bagian halaman">
      <ul className="no-scrollbar flex gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <li key={t.id}>
            <a
              href={`#${t.id}`}
              onClick={() => setActive(t.id)}
              className={cn(
                "block whitespace-nowrap border-b-2 px-3 py-3.5 text-sm font-semibold transition-colors sm:px-4",
                active === t.id ? "border-brand-600 text-brand-800" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {t.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
