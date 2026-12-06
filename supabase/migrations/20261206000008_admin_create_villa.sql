-- Admin boleh membuat villa atas nama owner (onboarding concierge).
create policy "villa: admin buat atas nama owner" on public.villas
  for insert to authenticated with check (private.is_admin());
