"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function confirmCalendar(villaId: string) {
  const { supabase } = await requireUser();
  await supabase.from("villas").update({ calendar_confirmed_at: new Date().toISOString() }).eq("id", villaId);
  revalidatePath("/owner");
}

export async function setVillaActive(villaId: string, active: boolean) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("villas")
    .update({ status: active ? "published" : "inactive" })
    .eq("id", villaId);
  revalidatePath("/owner");
  return error ? { error: "Gagal mengubah status villa." } : { ok: true };
}
