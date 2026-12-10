-- ============================================================
-- ShopKhata — cloud sync (one private snapshot per Supabase user)
--
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run.
-- It is independent of 001_init.sql (the fully normalised schema):
-- you do NOT need 001 for cloud sync to work.
--
-- Security model:
--   * RLS is ON and there is no policy for the `anon` role, so the
--     public anon key alone can read or write nothing here.
--   * A signed-in user can only touch the row where owner_id = their
--     own auth.uid(). Nobody can read another shop's data.
--   * No DELETE policy exists, so the snapshot cannot be deleted
--     from the browser.
-- ============================================================

create table if not exists public.shop_snapshots (
  owner_id   uuid primary key references auth.users(id) on delete cascade,
  data       jsonb       not null,
  version    bigint      not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.shop_snapshots enable row level security;

-- the anon role gets nothing at all
revoke all on public.shop_snapshots from anon;
grant select, insert, update on public.shop_snapshots to authenticated;

drop policy if exists "owner reads own snapshot"   on public.shop_snapshots;
drop policy if exists "owner inserts own snapshot" on public.shop_snapshots;
drop policy if exists "owner updates own snapshot" on public.shop_snapshots;

create policy "owner reads own snapshot" on public.shop_snapshots
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "owner inserts own snapshot" on public.shop_snapshots
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "owner updates own snapshot" on public.shop_snapshots
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Optimistic-concurrency guard: every save must bump the version by
-- exactly 1. If two devices save at the same time, the second one is
-- rejected instead of silently overwriting the first.
create or replace function public.shop_snapshots_guard()
returns trigger language plpgsql as $$
begin
  if new.version <> old.version + 1 then
    raise exception 'stale snapshot version (expected %, got %)', old.version + 1, new.version
      using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists shop_snapshots_guard on public.shop_snapshots;
create trigger shop_snapshots_guard
  before update on public.shop_snapshots
  for each row execute function public.shop_snapshots_guard();
