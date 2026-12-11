"use client";

import dynamic from "next/dynamic";
import type { MapVilla } from "./area-map";

const AreaMap = dynamic(() => import("./area-map").then((m) => m.AreaMap), {
  ssr: false,
  loading: () => <div className="h-[380px] animate-pulse rounded-3xl bg-surface sm:h-[460px]" />,
});

export function AreaMapLazy({ villas }: { villas: MapVilla[] }) {
  return <AreaMap villas={villas} />;
}
