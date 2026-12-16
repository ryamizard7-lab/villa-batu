-- Selfie dengan KTP tidak lagi diminta (keputusan Kucrut, 16 Des 2026).
-- Dokumen wajib sekarang 2: KTP + bukti kepemilikan (pemilik) atau surat kuasa (pengelola).
do $$
declare d text;
begin
  select pg_get_functiondef('public.submit_villa(jsonb)'::regprocedure) into d;
  if position($s$x.type in ('ktp', 'selfie_ktp', case$s$ in d) = 0 then
    raise exception 'submit_villa tidak sesuai dugaan, migrasi dihentikan';
  end if;
  d := replace(d, $s$x.type in ('ktp', 'selfie_ktp', case$s$, $s$x.type in ('ktp', case$s$);
  d := replace(d, $s$else 'ownership' end)) < 3 then$s$, $s$else 'ownership' end)) < 2 then$s$);
  execute d;
end $$;
