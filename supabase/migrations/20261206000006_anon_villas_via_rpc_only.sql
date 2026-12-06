-- Turis tanpa login membaca villa HANYA lewat public_villas() (kolom aman).
revoke all on table public.villas from anon;
