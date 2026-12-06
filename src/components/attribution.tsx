"use client";

import { useEffect } from "react";
import { captureAttribution } from "@/lib/tracking";

/** Menyimpan UTM & sumber kunjungan sekali per sesi (FR-27). */
export function AttributionCapture() {
  useEffect(() => {
    try {
      captureAttribution();
    } catch {}
  }, []);
  return null;
}
