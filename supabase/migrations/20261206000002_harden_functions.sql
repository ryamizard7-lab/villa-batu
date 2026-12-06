-- Ekstensi keluar dari schema public. earthdistance belum dipakai (radius 50 m dihitung haversine nanti).
drop extension if exists earthdistance;
drop extension if exists cube;
create schema if not exists extensions;
alter extension pg_trgm set schema extensions;

-- Fungsi helper & trigger dipindah ke schema private (tidak diekspos lewat API REST).
create schema if not exists private;
grant usage on schema private to anon, authenticated;

alter function public.is_admin() set schema private;
alter function public.has_live_subscription(uuid) set schema private;
alter function public.is_villa_public(uuid) set schema private;
alter function public.owns_villa(uuid) set schema private;
alter function public.set_updated_at() set schema private;
alter function public.handle_new_user() set schema private;
alter function public.guard_profile_columns() set schema private;
alter function public.guard_villa_columns() set schema private;
alter function public.enforce_photo_limit() set schema private;
alter function public.touch_calendar_confirmed() set schema private;

alter function private.is_admin() set search_path = public, private;
alter function private.has_live_subscription(uuid) set search_path = public, private;
alter function private.is_villa_public(uuid) set search_path = public, private;
alter function private.owns_villa(uuid) set search_path = public, private;
alter function private.set_updated_at() set search_path = public, private;
alter function private.handle_new_user() set search_path = public, private;
alter function private.guard_profile_columns() set search_path = public, private;
alter function private.guard_villa_columns() set search_path = public, private;
alter function private.enforce_photo_limit() set search_path = public, private;
alter function private.touch_calendar_confirmed() set search_path = public, private;

revoke execute on function private.set_updated_at(), private.handle_new_user(),
  private.guard_profile_columns(), private.guard_villa_columns(),
  private.enforce_photo_limit(), private.touch_calendar_confirmed()
  from public, anon, authenticated;
