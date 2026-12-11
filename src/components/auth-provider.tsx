"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { LoginPrompt } from "./login-prompt";

export type Viewer = { id: string; email: string | null; name: string | null; role: "user" | "owner" | "admin" };

type Ctx = {
  viewer: Viewer | null;
  ready: boolean;
  favorites: Set<string>;
  toggleFavorite: (villaId: string) => Promise<void>;
  askLogin: (reason?: string) => void;
};

const AuthCtx = createContext<Ctx | null>(null);

export function useViewer() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("AuthProvider hilang");
  return c;
}

/** Status login & daftar favorit di sisi browser, supaya halaman publik tetap bisa di-cache. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const sb = useMemo(() => createClient(), []);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [prompt, setPrompt] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (!u) {
      setViewer(null);
      setFavorites(new Set());
      setReady(true);
      return;
    }
    const [{ data: profile }, { data: favs }] = await Promise.all([
      sb.from("profiles").select("full_name, role").eq("id", u.id).maybeSingle(),
      sb.from("favorites").select("villa_id"),
    ]);
    setViewer({ id: u.id, email: u.email ?? null, name: profile?.full_name ?? null, role: (profile?.role as Viewer["role"]) ?? "user" });
    setFavorites(new Set((favs ?? []).map((f) => f.villa_id as string)));
    setReady(true);
  }, [sb]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron sekali dengan sesi Supabase
    load();
    const { data } = sb.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") load();
    });
    return () => data.subscription.unsubscribe();
  }, [sb, load]);

  const toggleFavorite = useCallback(
    async (villaId: string) => {
      if (!viewer) {
        setPrompt("Masuk dulu untuk menyimpan villa favoritmu.");
        return;
      }
      const on = favorites.has(villaId);
      const next = new Set(favorites);
      if (on) next.delete(villaId);
      else next.add(villaId);
      setFavorites(next); // optimistis
      const { error } = on
        ? await sb.from("favorites").delete().eq("villa_id", villaId).eq("user_id", viewer.id)
        : await sb.from("favorites").insert({ villa_id: villaId, user_id: viewer.id });
      if (error) setFavorites(favorites);
    },
    [viewer, favorites, sb],
  );

  const value = useMemo(
    () => ({ viewer, ready, favorites, toggleFavorite, askLogin: (r?: string) => setPrompt(r ?? "Masuk untuk melanjutkan.") }),
    [viewer, ready, favorites, toggleFavorite],
  );

  return (
    <AuthCtx.Provider value={value}>
      {children}
      {prompt && <LoginPrompt reason={prompt} onClose={() => setPrompt(null)} />}
    </AuthCtx.Provider>
  );
}
