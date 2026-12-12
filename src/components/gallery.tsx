"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { cn, photoUrl } from "@/lib/format";
import type { VillaPhoto } from "@/lib/types";

/** Geser foto memakai scroll-snap bawaan browser, jadi swipe di HP tetap mulus. */
function useSlider(count: number, start = 0) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);

  function go(i: number, instant = false) {
    const el = track.current;
    if (!el) return;
    const next = (i + count) % count;
    const still = instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: still ? "instant" : "smooth" });
  }
  function onScroll() {
    const el = track.current;
    if (el?.clientWidth) setIndex(Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))));
  }
  return { track, index, go, onScroll };
}

const TRACK = "no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain";

function Arrow({ dir, onClick }: { dir: "prev" | "next"; onClick: () => void }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === "prev" ? "Foto sebelumnya" : "Foto berikutnya"}
      className={cn(
        "absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md backdrop-blur transition hover:scale-105 hover:bg-white sm:grid",
        dir === "prev" ? "left-3 sm:left-4" : "right-3 sm:right-4",
      )}
    >
      <Icon className="h-5 w-5" aria-hidden />
    </button>
  );
}

/** Carousel foto villa: satu foto penuh, panah, penghitung, titik, foto kecil di desktop, dan layar penuh. */
export function Gallery({ photos, name }: { photos: VillaPhoto[]; name: string }) {
  const { track, index, go, onScroll } = useSlider(photos.length);
  const thumbs = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);

  // Foto kecil yang aktif selalu terlihat di barisnya (tanpa menggeser halaman).
  useEffect(() => {
    const row = thumbs.current;
    const el = row?.children[index] as HTMLElement | undefined;
    if (row && el) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
  }, [index]);

  if (!photos.length) {
    return <div className="aspect-[16/9] rounded-card bg-surface" />;
  }
  const many = photos.length > 1;
  const alt = (p: VillaPhoto, i: number) => p.alt_text ?? `${name} foto ${i + 1}`;

  return (
    <section aria-roledescription="carousel" aria-label={`Foto ${name}`}>
      <div className="group relative isolate aspect-[4/3] overflow-hidden rounded-3xl bg-surface shadow-card sm:aspect-auto sm:h-[480px]">
        <div ref={track} onScroll={onScroll} className={TRACK}>
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setFull(true)}
              tabIndex={i === index ? 0 : -1}
              aria-label={`Buka foto ${i + 1} dari ${photos.length} layar penuh`}
              className="relative h-full w-full shrink-0 cursor-zoom-in snap-center snap-always overflow-hidden"
            >
              <Image
                src={photoUrl(p.storage_path)}
                alt={alt(p, i)}
                fill
                priority={i === 0}
                // Foto sebelum/sesudahnya dimuat lebih dulu supaya tidak kosong saat digeser.
                loading={i === 0 ? undefined : Math.abs(i - index) <= 1 || i === photos.length - 1 ? "eager" : "lazy"}
                sizes="(max-width: 1280px) 100vw, 1232px"
                quality={80}
                className={cn("object-cover transition-transform duration-700 ease-out motion-reduce:transition-none", i === index ? "scale-100" : "scale-110")}
              />
            </button>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent" />
        {many && (
          <>
            <Arrow dir="prev" onClick={() => go(index - 1)} />
            <Arrow dir="next" onClick={() => go(index + 1)} />
            {photos.length <= 10 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center gap-1.5" aria-hidden>
                {photos.map((p, i) => (
                  <span key={p.id} className={cn("h-1.5 rounded-full bg-white transition-all duration-300", i === index ? "w-6" : "w-1.5 opacity-60")} />
                ))}
              </div>
            )}
          </>
        )}
        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs font-semibold tabular-nums text-white backdrop-blur-sm">
          <Expand className="h-3.5 w-3.5" aria-hidden /> {index + 1}/{photos.length}
        </span>
      </div>

      {many && (
        <div ref={thumbs} className="no-scrollbar relative mt-3 hidden gap-2.5 overflow-x-auto p-1 sm:flex">
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Lihat foto ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative h-16 w-24 shrink-0 overflow-hidden rounded-xl transition duration-300",
                i === index ? "ring-2 ring-brand-600 ring-offset-2" : "opacity-60 hover:opacity-100",
              )}
            >
              <Image src={photoUrl(p.storage_path)} alt="" fill sizes="96px" className="object-cover" quality={70} />
            </button>
          ))}
        </div>
      )}

      {full && (
        <Lightbox
          photos={photos}
          name={name}
          start={index}
          onClose={(i) => {
            setFull(false);
            go(i, true);
          }}
        />
      )}
    </section>
  );
}

/** Tampilan layar penuh. <dialog> bawaan mengurus fokus dan tombol Esc. */
function Lightbox({ photos, name, start, onClose }: { photos: VillaPhoto[]; name: string; start: number; onClose: (index: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { track, index, go, onScroll } = useSlider(photos.length, start);

  useEffect(() => {
    const d = dialog.current;
    const t = track.current;
    d?.showModal();
    t?.scrollTo({ left: start * t.clientWidth, behavior: "instant" });
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      d?.close();
    };
  }, [start, track]);

  return (
    <dialog
      ref={dialog}
      aria-label={`Foto ${name} layar penuh`}
      onCancel={(e) => {
        e.preventDefault();
        onClose(index);
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        go(index + (e.key === "ArrowRight" ? 1 : -1));
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-white animate-[fade-in_.2s_ease-out]"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <p className="min-w-0 truncate text-sm font-semibold">
            {name} <span className="ml-2 font-normal tabular-nums text-white/70">{index + 1}/{photos.length}</span>
          </p>
          <button type="button" onClick={() => onClose(index)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Tutup">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="relative min-h-0 flex-1 pb-4">
          <div ref={track} onScroll={onScroll} className={TRACK}>
            {photos.map((p, i) => (
              <div key={p.id} className="relative h-full w-full shrink-0 snap-center snap-always">
                <Image src={photoUrl(p.storage_path)} alt={p.alt_text ?? `${name} foto ${i + 1}`} fill sizes="100vw" quality={80} className="object-contain" />
              </div>
            ))}
          </div>
          {photos.length > 1 && (
            <>
              <Arrow dir="prev" onClick={() => go(index - 1)} />
              <Arrow dir="next" onClick={() => go(index + 1)} />
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
