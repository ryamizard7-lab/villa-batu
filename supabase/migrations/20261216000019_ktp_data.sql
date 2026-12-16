-- Data KTP hasil baca foto (NIK, nama, alamat, dll), dicek admin saat ACC.
alter table public.profiles add column if not exists ktp_data jsonb;

do $$
declare d text;
begin
  -- Simpan bersama NIK saat pengajuan (hanya objek kecil, selain itu diabaikan).
  select pg_get_functiondef('public.submit_villa(jsonb)'::regprocedure) into d;
  if position('update public.profiles set nik = v_nik,' in d) = 0 then
    raise exception 'submit_villa tidak sesuai dugaan';
  end if;
  d := replace(d, 'update public.profiles set nik = v_nik,',
    'update public.profiles set nik = v_nik, ktp_data = case when jsonb_typeof(p -> ''ktp'') = ''object'' and pg_column_size(p -> ''ktp'') < 4000 then p -> ''ktp'' end,');
  execute d;
end $$;

do $$
declare d text; f regprocedure;
begin
  -- Setelah terverifikasi, data KTP sama seperti NIK: tidak bisa diubah sendiri.
  select t.tgfoid::regprocedure into f from pg_trigger t where t.tgrelid = 'public.profiles'::regclass and not t.tgisinternal
    and pg_get_functiondef(t.tgfoid) like '%Perubahan ini perlu persetujuan admin%' limit 1;
  if f is null then raise exception 'trigger profil tidak ditemukan'; end if;
  select pg_get_functiondef(f) into d;
  d := replace(d, 'or new.nik is distinct from old.nik)', 'or new.nik is distinct from old.nik or new.ktp_data is distinct from old.ktp_data)');
  execute d;
end $$;
