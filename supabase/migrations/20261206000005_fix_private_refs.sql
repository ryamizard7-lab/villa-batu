-- Badan fungsi masih memanggil public.<helper> setelah dipindah ke schema private.
create or replace function private.is_villa_public(p_villa uuid)
returns boolean language sql stable security definer set search_path = public, private as $$
  select exists (
    select 1 from public.villas v
    where v.id = p_villa
      and v.status in ('published', 'under_review')
      and private.has_live_subscription(v.owner_id)
  );
$$;

create or replace function private.guard_profile_columns()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if private.is_admin() or auth.uid() is null then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.verified_at is distinct from old.verified_at
     or new.verified_by is distinct from old.verified_by
     or new.bank_account_verified is distinct from old.bank_account_verified
     or new.locked_until is distinct from old.locked_until then
    raise exception 'Tidak diizinkan mengubah kolom ini';
  end if;
  return new;
end $$;

create or replace function private.guard_villa_columns()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if private.is_admin() or auth.uid() is null then
    return new;
  end if;
  if new.owner_id is distinct from old.owner_id
     or new.approved_at is distinct from old.approved_at
     or new.approved_by is distinct from old.approved_by
     or new.nib_verified_at is distinct from old.nib_verified_at
     or new.nib_deadline is distinct from old.nib_deadline
     or new.duplicate_of is distinct from old.duplicate_of
     or new.rejection_reason is distinct from old.rejection_reason then
    raise exception 'Tidak diizinkan mengubah kolom ini';
  end if;
  if new.status is distinct from old.status
     and not (old.status in ('published', 'inactive') and new.status in ('published', 'inactive')) then
    raise exception 'Status villa hanya bisa diubah admin';
  end if;
  return new;
end $$;

create or replace function private.enforce_photo_limit()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare
  v_max integer;
  v_count integer;
begin
  if private.is_admin() or auth.uid() is null then return new; end if;
  select p.max_photos into v_max
  from public.villas v
  join public.subscriptions s on s.user_id = v.owner_id
  join public.packages p on p.id = s.package_id
  where v.id = new.villa_id;
  select count(*) into v_count from public.villa_photos where villa_id = new.villa_id;
  if v_max is not null and v_count >= v_max then
    raise exception 'Paket Anda maks. % foto', v_max;
  end if;
  return new;
end $$;

revoke execute on function private.guard_profile_columns(), private.guard_villa_columns(),
  private.enforce_photo_limit() from public, anon, authenticated;
