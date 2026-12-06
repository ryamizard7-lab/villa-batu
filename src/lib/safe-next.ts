/** Hanya izinkan redirect ke path internal (cegah open redirect). */
export function safeNext(next: string | null | undefined, fallback = "/owner") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
