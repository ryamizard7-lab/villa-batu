"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/format";

/** Bar harga di bawah layar HP. Menyingkir saat form booking terlihat supaya tidak menutupi isian. */
export function MobileBookBar({ price, unit }: { price: string; unit: string }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const form = document.getElementById("booking");
    if (!form) return;
    const obs = new IntersectionObserver(([e]) => setHidden(e.isIntersecting), { rootMargin: "0px 0px -80px 0px" });
    obs.observe(form);
    return () => obs.disconnect();
  }, []);
  return (
    <div
      inert={hidden}
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-line bg-white px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-transform motion-reduce:transition-none lg:hidden",
        hidden && "translate-y-full",
      )}
    >
      <p className="text-sm">
        <b>{price}</b> <span className="text-muted">/ {unit}</span>
      </p>
      <a href="#booking" className="rounded-full bg-accent-400 px-5 py-3 text-sm font-bold text-ink">
        Cek tanggal
      </a>
    </div>
  );
}
