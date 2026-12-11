-- ============================================================
-- ShopKhata — automatic cloud snapshot history & rollback
-- Keeps the latest 25 previous versions whenever shop_snapshots
-- is updated or deleted so bad syncs can be rolled back.
-- ============================================================

create table if not exists public.shop_snapshot_history (
  id         bigserial   primary key,
  owner_id   uuid        not null references auth.users(id) on delete cascade,
  version    bigint      not null,
  data       jsonb       not null,
  saved_at   timestamptz not null default now()
);

create index if not exists shop_snapshot_history_owner_saved_idx
  on public.shop_snapshot_history (owner_id, saved_at desc);

alter table public.shop_snapshot_history enable row level security;

revoke all on public.shop_snapshot_history from anon;
grant select on public.shop_snapshot_history to authenticated;

drop policy if exists "owner reads own snapshot history" on public.shop_snapshot_history;
create policy "owner reads own snapshot history" on public.shop_snapshot_history
  for select to authenticated
  using (owner_id = (select auth.uid()));

create or replace function public.archive_shop_snapshot()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.shop_snapshot_history (owner_id, version, data, saved_at)
  values (old.owner_id, old.version, old.data, coalesce(old.updated_at, now()));

  delete from public.shop_snapshot_history
  where owner_id = old.owner_id
    and id not in (
      select id from public.shop_snapshot_history
      where owner_id = old.owner_id
      order by saved_at desc, id desc
      limit 25
    );
  return new;
end $$;

drop trigger if exists shop_snapshots_archive on public.shop_snapshots;
create trigger shop_snapshots_archive
  before update or delete on public.shop_snapshots
  for each row execute function public.archive_shop_snapshot();
