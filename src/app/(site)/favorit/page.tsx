import type { Metadata } from "next";
import { FavoriteList } from "./favorite-list";

export const metadata: Metadata = { title: "Villa favorit", robots: { index: false } };

export default function FavoritPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="mb-6 text-2xl font-extrabold tracking-tight sm:text-3xl">Favorit</h1>
      <FavoriteList />
    </div>
  );
}
