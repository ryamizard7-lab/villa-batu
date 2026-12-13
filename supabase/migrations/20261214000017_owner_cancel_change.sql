-- Owner boleh membatalkan usulannya sendiri selama admin belum memutuskan.
create policy "perubahan: owner batalkan" on public.villa_pending_changes
  for delete to authenticated using (private.owns_villa(villa_id) and status = 'pending');
