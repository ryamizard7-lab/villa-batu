"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { createClient } from "@/lib/supabase/client";
import { areaLabel, photoUrl } from "@/lib/format";

type Item = {
  slug: string;
  name: string;
  village: string | null;
  area: string;
  cover_path: string | null;
};

const POPULAR = ["Kolam renang", "Dekat Jatim Park", "Rombongan 30 orang", "Karaoke", "View gunung", "Bumiaji"];

type Fac = { slug: string; name: string };
type Filter = { label: string; href: string };

/** Kata sehari-hari → kata di nama fasilitas. */
const ALIAS: Record<string, string> = {
  pool: "kolam",
  renang: "kolam",
  berenang: "kolam",
  bbq: "bbq",
  barbeque: "bbq",
  bakar: "bbq",
  nyanyi: "karaoke",
  parkir: "parkir",
  wifi: "wi",
  internet: "wi",
  dapur: "dapur",
  masak: "dapur",
  ac: "ac",
  air: "air",
  panas: "panas",
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Ikon cari di header: diklik membuka kolom ketik nama villa dengan saran langsung. */
export function HeaderSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [facs, setFacs] = useState<Fac[]>([]);
  const [active, setActive] = useState(-1); // -1 = belum memilih saran
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // Daftar nama villa diambil sekali saat kolom pertama kali dibuka.
  useEffect(() => {
    if (!open || items) return;
    const sb = createClient();
    sb.from("facilities")
      .select("slug, name")
      .order("sort_order")
      .then(({ data }) => setFacs((data ?? []) as Fac[]));
    sb.rpc("public_villas")
      .select("slug, name, village, area, cover_path")
      .order("name")
      .then(({ data }) => setItems((data ?? []) as Item[]));
  }, [open, items]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) =>
      box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const results = useMemo(() => {
    const t = norm(q);
    if (!items) return [];
    if (!t) return items.slice(0, 6);
    return items
      .map((v) => {
        const n = norm(v.name);
        const where = norm(`${v.village ?? ""} ${v.area}`);
        const score = n.startsWith(t)
          ? 3
          : n.split(" ").some((w) => w.startsWith(t))
            ? 2
            : n.includes(t)
              ? 1.5
              : where.includes(t)
                ? 1
                : 0;
        return { v, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((r) => r.v);
  }, [items, q]);

  // Saran filter: fasilitas & area yang cocok dengan ketikan, mis. "kolam renang" → filter Kolam renang.
  const filters = useMemo<Filter[]>(() => {
    const words = norm(q)
      .split(" ")
      .filter((w) => w.length >= 2);
    if (!words.length) return [];
    const keys = words.map((w) => ALIAS[w] ?? w);
    const hit = (name: string) => {
      const parts = norm(name).split(" ");
      return keys.some(
        (k) => k.length >= 2 && parts.some((p) => p.startsWith(k)),
      );
    };
    const out: Filter[] = facs
      .filter((f) => hit(f.name))
      .slice(0, 3)
      .map((f) => ({
        label: `Fasilitas: ${f.name}`,
        href: `/villa?fasilitas=${f.slug}`,
      }));
    for (const a of siteConfig.areas) {
      if (
        keys.some(
          (k) =>
            k.length >= 3 && norm(a.label.replace("Kec. ", "")).startsWith(k),
        )
      )
        out.push({ label: `Area: ${a.label}`, href: `/villa?area=${a.value}` });
    }
    const people = q.match(/(\d{1,3})\s*(orang|tamu|pax|org)?/i);
    if (people && Number(people[1]) > 1)
      out.push({
        label: `Muat ${people[1]}+ orang`,
        href: `/villa?tamu=${people[1]}`,
      });
    return out;
  }, [facs, q]);

  function go(href: string) {
    close();
    router.push(href);
  }

  function close() {
    setOpen(false);
    setQ("");
    setActive(-1);
  }
  function goVilla(slug: string) {
    close();
    router.push(`/villa/${slug}`);
  }
  function goSearch() {
    const t = q.trim();
    close();
    router.push(t ? `/villa?q=${encodeURIComponent(t)}` : "/villa");
  }

  // Kolom cari lebar ala Shopee: mengisi ruang antara logo dan menu akun, tombol cari hijau di ujung kanan.
  return (
    <>
      <div ref={box} className="min-w-0 flex-1">
        <div className="relative w-full">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              // Enter langsung ke villa hanya bila sarannya dipilih atau namanya diketik lengkap.
              const pick = results[active] ?? results.find((v) => norm(v.name) === norm(q));
              if (pick) goVilla(pick.slug);
              else goSearch();
            }}
            className="flex h-10 items-stretch overflow-hidden rounded-xl border border-[#dfe5e1] bg-white transition-colors focus-within:border-brand-500 sm:h-11"
          >
            <span className="relative flex min-w-0 flex-1">
            {!q && (
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center truncate text-sm text-[#9aa5a0] sm:left-4 sm:text-[15px]" aria-hidden>
                <span className="sm:hidden">Cari villa</span>
                <span className="hidden sm:inline">Cari villa &amp; fasilitas</span>
              </span>
            )}
            <input
              ref={input}
              type="text"
              inputMode="search"
              autoComplete="off"
              enterKeyHint="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, -1));
                }
              }}
              aria-label="Cari nama villa atau fasilitas"
              role="combobox"
              aria-expanded={open}
              aria-controls="saran-villa"
              aria-autocomplete="list"
              aria-activedescendant={results[active] ? `saran-${results[active].slug}` : undefined}
              onFocus={() => setOpen(true)}
              className="min-w-0 flex-1 bg-transparent pl-3 pr-1 text-sm outline-none sm:pl-4 sm:text-[15px]"
            />
            </span>
            {q && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setActive(-1);
                  input.current?.focus();
                }}
                className="mr-1 grid h-8 min-h-0! min-w-0! w-8 self-center place-items-center rounded-full text-muted hover:bg-surface"
                aria-label="Hapus teks"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="grid min-h-0! min-w-0! shrink-0 place-items-center bg-brand-600 px-4 text-white transition hover:bg-brand-700 sm:px-6"
              aria-label="Cari"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />
            </button>
          </form>

          <div className={`${open ? "" : "hidden"} fixed inset-x-3 top-[60px] max-h-[75vh] overflow-y-auto sm:absolute sm:inset-x-0 sm:top-full sm:mt-2 sm:max-h-none sm:overflow-hidden rounded-2xl border border-line bg-white shadow-float`}>
            {!q.trim() && (
            <div className="border-b border-line px-4 pb-3 pt-3">
              <p className="mb-2 text-xs font-semibold text-muted">Pencarian populer</p>
              <div className="flex flex-wrap gap-2">
                {POPULAR.map((k) => (
                  <button key={k} type="button" onClick={() => go(`/villa?q=${encodeURIComponent(k)}`)} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink">
                    {k}
                  </button>
                ))}
              </div>
            </div>
          )}
          {filters.length > 0 && (
              <div className="border-b border-line px-4 pb-3 pt-3">
                <p className="mb-2 text-xs font-semibold text-muted">
                  Terapkan filter
                </p>
                <div className="flex flex-wrap gap-2">
                  {filters.map((f) => (
                    <button
                      key={f.href}
                      type="button"
                      onClick={() => go(f.href)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-brand-600 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-800 hover:bg-brand-100"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />{" "}
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="px-4 pb-1 pt-3 text-xs font-semibold text-muted">
              {q.trim()
                ? "Nama villa yang cocok"
                : `Villa di ${siteConfig.name}`}
            </p>
            <ul id="saran-villa" role="listbox">
              {items === null && (
                <li className="px-4 py-3 text-sm text-muted">Memuat…</li>
              )}
              {items && results.length === 0 && (
                <li className="px-4 py-3 text-sm text-muted">
                  Tidak ada nama villa yang cocok
                  {filters.length ? ", coba filter di atas" : ""}.
                </li>
              )}
              {results.map((v, i) => (
                <li key={v.slug} id={`saran-${v.slug}`} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => goVilla(v.slug)}
                    className={`flex w-full items-center gap-3 px-4 py-2 text-left ${i === active ? "bg-surface" : ""}`}
                  >
                    <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-surface">
                      <Image
                        src={photoUrl(v.cover_path)}
                        alt=""
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {v.name}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {v.village ? `${v.village}, ` : ""}
                        {areaLabel(v.area as "batu").replace("Kec. ", "")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {q.trim() && (
              <button
                type="button"
                onClick={goSearch}
                className="flex w-full items-center gap-2 border-t border-line px-4 py-3 text-left text-sm font-semibold text-brand-700 hover:bg-surface"
              >
                <Search className="h-4 w-4" aria-hidden /> Cari semua untuk
                &ldquo;{q.trim()}&rdquo;
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
