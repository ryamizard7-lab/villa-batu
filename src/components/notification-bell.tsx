"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { visitorId } from "@/lib/tracking";
import { cn } from "@/lib/format";

type Notif = { id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };

function ago(ts: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(ts)) / 60_000));
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
  return `${Math.floor(m / 1440)} hari lalu`;
}

/** Lonceng notifikasi dashboard (FR-25). Dicek tiap menit selama tab terlihat. */
export function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const seen = useRef<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const sb = createClient();
    const [{ data }, { count }] = await Promise.all([
      sb.from("notifications").select("id, title, body, link, read_at, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
      sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
    ]);
    const list = (data ?? []) as Notif[];
    const newest = list[0];
    if (newest && seen.current && newest.created_at > seen.current && !newest.read_at && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(newest.title, { body: newest.body ?? undefined, tag: newest.id });
      } catch {
        // Chrome Android hanya mendukung notifikasi lewat service worker.
      }
    }
    seen.current = newest?.created_at ?? seen.current ?? new Date(0).toISOString();
    setItems(list);
    setUnread(count ?? 0);
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca awal dari server
    load();
    if ("Notification" in window) setPermission(Notification.permission);
    // Catat perangkat owner supaya ulasan dari perangkat yang sama bisa ditandai (FR-18).
    createClient().rpc("record_device", { p_visitor: visitorId() }).then(() => {});
    const tick = setInterval(() => document.visibilityState === "visible" && load(), 60_000);
    const onVisible = () => document.visibilityState === "visible" && load();
    const onClick = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [load]);

  async function markRead(ids: string[]) {
    if (!ids.length) return;
    const now = new Date().toISOString();
    setItems((p) => p.map((n) => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n)));
    await createClient().from("notifications").update({ read_at: now }).in("id", ids).is("read_at", null);
    load();
  }

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="relative grid h-11 w-11 place-items-center rounded-full border border-line hover:bg-surface" aria-expanded={open} aria-label={`Notifikasi, ${unread} belum dibaca`}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-16 z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-white shadow-float sm:absolute sm:inset-x-auto sm:right-0 sm:top-13 sm:w-96">
          <div className="sticky top-0 flex items-center justify-between border-b border-line bg-white px-4 py-2">
            <p className="font-bold">Notifikasi</p>
            {unread > 0 && (
              <button type="button" onClick={() => markRead(items.filter((i) => !i.read_at).map((i) => i.id))} className="text-xs font-semibold text-brand-700 underline">
                Tandai semua dibaca
              </button>
            )}
          </div>
          {permission === "default" && (
            <button type="button" onClick={async () => setPermission(await Notification.requestPermission())} className="w-full border-b border-line bg-brand-50 px-4 py-2 text-left text-xs font-semibold text-brand-800">
              Nyalakan notifikasi browser selama dashboard terbuka
            </button>
          )}
          {items.length === 0 && <p className="p-6 text-center text-sm text-muted">Belum ada notifikasi.</p>}
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    markRead(n.read_at ? [] : [n.id]);
                    setOpen(false);
                    if (n.link) router.push(n.link);
                  }}
                  className={cn("block w-full px-4 py-3 text-left hover:bg-surface", !n.read_at && "bg-brand-50/60")}
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="text-sm font-semibold">{n.title}</span>
                    <span className="shrink-0 text-[11px] text-muted">{ago(n.created_at)}</span>
                  </span>
                  {n.body && <span className="mt-0.5 block text-xs text-muted">{n.body}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
