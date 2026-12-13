"use client";

// Dipakai bila layout utama sendiri gagal, jadi tidak boleh bergantung pada CSS situs.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "20vh 1rem" }}>
        <h1>Halaman gagal dimuat</h1>
        <p>Coba muat lagi sebentar lagi.</p>
        <button onClick={retry} style={{ padding: "12px 24px", borderRadius: 999, border: 0, background: "#168151", color: "#fff", fontWeight: 700 }}>Coba lagi</button>
      </body>
    </html>
  );
}
