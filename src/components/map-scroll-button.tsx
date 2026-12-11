"use client";

import { useEffect, useState } from "react";
import { Map as MapIcon } from "lucide-react";

/** Tombol "Peta" melayang di HP: muncul saat daftar villa sudah ditarik naik, kembali ke peta saat diketuk. */
export function MapScrollButton() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 0.35);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`fixed bottom-20 left-1/2 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-lg transition lg:hidden ${show ? "opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
    >
      Peta <MapIcon className="h-4 w-4" aria-hidden />
    </button>
  );
}
