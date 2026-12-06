"use client";

import { useEffect } from "react";
import { track } from "@/lib/tracking";

type Props = {
  type: "lihat_detail" | "search";
  villaId?: string;
  props?: Record<string, unknown>;
};

export function TrackOnMount({ type, villaId, props }: Props) {
  const key = JSON.stringify(props ?? {});
  useEffect(() => {
    track(type, villaId, props);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, villaId, key]);
  return null;
}
