"use client";

import dynamic from "next/dynamic";
import type { MapVilla } from "./area-map";

const AreaMap = dynamic(() => import("./area-map").then((m) => m.AreaMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-[380px] animate-pulse rounded-3xl bg-surface sm:min-h-[460px]" />,
});

export function AreaMapLazy({ villas, variant = "home" }: { villas: MapVilla[]; variant?: "home" | "search" }) {
  return <AreaMap villas={villas} variant={variant} />;
}
