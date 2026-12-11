-- Villa favorit milik pengguna yang login.
create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  villa_id uuid not null references public.villas (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, villa_id)
);
create index favorites_villa_idx on public.favorites (villa_id);

alter table public.favorites enable row level security;
create policy "favorit: pengguna lihat miliknya" on public.favorites
  for select to authenticated using (user_id = (select auth.uid()));
create policy "favorit: pengguna tambah miliknya" on public.favorites
  for insert to authenticated with check (user_id = (select auth.uid()) and private.is_villa_public(villa_id));
create policy "favorit: pengguna hapus miliknya" on public.favorites
  for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.favorites from anon;
