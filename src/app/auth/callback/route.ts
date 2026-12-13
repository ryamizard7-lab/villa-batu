import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { homeFor } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

/** Menukar kode OAuth/PKCE atau token email menjadi sesi. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const supabase = await createClient();

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }
  if (!ok) return NextResponse.redirect(`${origin}/masuk?error=link`);
  let next = safeNext(searchParams.get("next"), "");
  if (!next) {
    const { data } = await supabase.auth.getUser();
    next = data.user ? await homeFor(supabase, data.user.id) : "/";
  }
  return NextResponse.redirect(`${origin}${next}`);
}
