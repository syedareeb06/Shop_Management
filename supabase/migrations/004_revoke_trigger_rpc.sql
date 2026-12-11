-- ============================================================
-- Security hardening: revoke RPC execution of trigger functions
-- from PUBLIC, anon, and authenticated roles. Postgres triggers
-- still execute them automatically on INSERT/UPDATE/DELETE.
-- ============================================================

revoke all on function public.archive_shop_snapshot() from public, anon, authenticated;
revoke all on function public.shop_snapshots_guard() from public, anon, authenticated;
