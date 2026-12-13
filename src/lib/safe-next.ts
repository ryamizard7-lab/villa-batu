/** Hanya izinkan redirect ke path internal (cegah open redirect). */
export function safeNext(next: string | null | undefined, fallback = "/owner") {
  // Browser membuang tab/baris baru di URL, jadi "/<tab>/situs-lain" juga harus ditolak.
  if (!next || !/^\/(?![/\\])/.test(next) || /[\u0000-\u001f\\]/.test(next)) return fallback;
  return next;
}
