/**
 * ShopKhata ⇄ Supabase cloud sync.
 *
 * The app keeps working exactly as before (fast, local-first store). When the
 * two env vars below are set, the whole database is additionally saved to a
 * private row in Supabase (table `shop_snapshots`, see
 * supabase/migrations/002_cloud_sync.sql) and shared between your devices.
 *
 *   VITE_SUPABASE_URL        https://<project-ref>.supabase.co
 *   VITE_SUPABASE_ANON_KEY   the public "anon" / publishable key (never the service-role key)
 *
 * Without the env vars nothing in this file does anything (phase = "off").
 */
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { create } from "zustand";
import { useApp } from "./store";
import { buildSeed, normalizeDb } from "./seed";
import { checkLoginRateLimit, recordLoginFailure, clearLoginFailures } from "./auth";
import type { DB } from "./types";

/* ------------------------------------------------------------------ */
/* client                                                              */
/* ------------------------------------------------------------------ */

const env = ((import.meta as any).env ?? {}) as Record<string, string | undefined>;
const SUPABASE_URL = env.VITE_SUPABASE_URL?.trim();
const SUPABASE_KEY = env.VITE_SUPABASE_ANON_KEY?.trim();

export const cloudEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

const sb: SupabaseClient | null = cloudEnabled
  ? createClient(SUPABASE_URL!, SUPABASE_KEY!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;

/* ------------------------------------------------------------------ */
/* observable status                                                   */
/* ------------------------------------------------------------------ */

export type CloudPhase = "off" | "starting" | "signed-out" | "connecting" | "ready";
export type SyncState = "idle" | "pending" | "saving" | "saved" | "offline" | "error" | "conflict";

interface CloudState {
  phase: CloudPhase;
  sync: SyncState;
  email: string | null;
  lastSyncedAt: string | null;
  remoteUpdatedAt: string | null;
  message: string | null;
}

export const useCloud = create<CloudState>(() => ({
  phase: cloudEnabled ? "starting" : "off",
  sync: "idle",
  email: null,
  lastSyncedAt: null,
  remoteUpdatedAt: null,
  message: null,
}));

const setSync = (sync: SyncState, message: string | null = null) => useCloud.setState({ sync, message });
const markSaved = () => useCloud.setState({ sync: "saved", message: null, lastSyncedAt: new Date().toISOString() });

/* ------------------------------------------------------------------ */
/* per-device bookkeeping                                              */
/* ------------------------------------------------------------------ */

const META_KEY = "shopkhata_cloud_meta_v1";
const STASH_KEY = "shopkhata_pre_cloud_backup";

/** version = the cloud version this device's data is based on; dirty = unsaved local edits. */
interface Meta { userId: string; version: number; dirty: boolean }

function readMeta(uid: string): Meta | null {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) || "null");
    return m && m.userId === uid && typeof m.version === "number" ? (m as Meta) : null;
  } catch { return null; }
}
function writeMeta(m: Meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch { /* storage full / blocked */ }
}

/** Safety net: before cloud data replaces this device's data, keep one copy of the old data. */
function stashLocal() {
  try {
    localStorage.setItem(STASH_KEY, JSON.stringify({ at: new Date().toISOString(), db: useApp.getState().db }));
  } catch { /* too big for storage — nothing more we can do */ }
}

const isPristine = (db: DB) => {
  try { return JSON.stringify(db) === JSON.stringify(buildSeed()); } catch { return false; }
};

const looksLikeDb = (d: any): d is DB =>
  d && typeof d === "object" && Array.isArray(d.customers) && Array.isArray(d.milkEntries) && d.settings && typeof d.settings.shopName === "string";

/* ------------------------------------------------------------------ */
/* engine                                                              */
/* ------------------------------------------------------------------ */

let userId: string | null = null;
let applying = false;          // true while we write cloud data into the store (must not count as a local edit)
let started = false;
let debounce: ReturnType<typeof setTimeout> | undefined;
let poller: ReturnType<typeof setInterval> | undefined;
let listenersOn = false;

/** run one sync job at a time */
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const next = chain.then(job, job);
  chain = next.catch(() => undefined);
  return next;
}

function fail(err: { message?: string; code?: string } | null | undefined) {
  const msg = err?.message ?? "Unknown error";
  if (err?.code === "42P01" || err?.code === "PGRST205" || /shop_snapshots/.test(msg) && /not find|does not exist/i.test(msg)) {
    setSync("error", "The cloud table is missing. Run supabase/migrations/002_cloud_sync.sql in the Supabase SQL editor.");
  } else if (!navigator.onLine || /failed to fetch|networkerror|network request failed|load failed|timeout/i.test(msg)) {
    setSync("offline", "Offline — changes are kept on this device and will upload when you're back online.");
  } else {
    setSync("error", msg);
  }
}

function conflict(remoteUpdatedAt: string | null) {
  clearTimeout(debounce);
  useCloud.setState({ sync: "conflict", remoteUpdatedAt, message: null });
}

/** replace this device's data with the cloud copy */
async function applyRemote(uid: string): Promise<boolean> {
  if (!sb) return false;
  const { data, error } = await sb.from("shop_snapshots").select("data, version, updated_at").eq("owner_id", uid).maybeSingle();
  if (error) { fail(error); return false; }
  if (!data) { fail({ message: "No cloud copy found." }); return false; }
  if (!looksLikeDb(data.data)) { setSync("error", "The cloud copy doesn't look like ShopKhata data, so it was not loaded."); return false; }
  if (!isPristine(useApp.getState().db)) stashLocal();
  applying = true;
  try { useApp.setState({ db: normalizeDb(data.data as DB) }); } finally { applying = false; }
  writeMeta({ userId: uid, version: Number(data.version), dirty: false });
  markSaved();
  return true;
}

/** bring this device and the cloud in line (first connect, polling, after a rejected save) */
async function reconcile(): Promise<void> {
  if (!sb || !userId) return;
  const uid = userId;
  const { data: head, error } = await sb.from("shop_snapshots").select("version, updated_at").eq("owner_id", uid).maybeSingle();
  if (error) return fail(error);

  const local = useApp.getState().db;
  const meta = readMeta(uid);

  // 1) nothing in the cloud yet → upload what this device has
  if (!head) {
    setSync("saving");
    const { error: e2 } = await sb.from("shop_snapshots").insert({ owner_id: uid, data: local, version: 1 });
    if (e2) return e2.code === "23505" ? reconcile() : fail(e2);
    const changed = useApp.getState().db !== local;
    writeMeta({ userId: uid, version: 1, dirty: changed });
    if (changed) { setSync("pending"); schedule(); } else markSaved();
    return;
  }

  const remoteVersion = Number(head.version);
  const remoteAt: string | null = head.updated_at ?? null;

  // 2) this device has never synced with this account
  if (!meta) {
    if (isPristine(local)) { await applyRemote(uid); return; }   // fresh browser: just take the cloud copy
    return conflict(remoteAt);                                  // device has its own data: let the owner choose
  }

  // 3) already based on the latest cloud version
  if (meta.version === remoteVersion) {
    if (meta.dirty) return flush();
    useCloud.setState({ remoteUpdatedAt: remoteAt });
    if (useCloud.getState().sync !== "saved") markSaved();
    return;
  }

  // 4) cloud moved on (another device saved)
  if (meta.version < remoteVersion) {
    if (meta.dirty) return conflict(remoteAt);                  // edits on both sides
    await applyRemote(uid);
    return;
  }

  // 5) cloud is *behind* this device (table restored/reset) → ask
  return conflict(remoteAt);
}

/** upload local edits (optimistic: only succeeds if nobody else saved in between) */
async function flush(): Promise<void> {
  if (!sb || !userId) return;
  if (useCloud.getState().sync === "conflict") return;
  const uid = userId;
  const meta = readMeta(uid);
  if (!meta) return reconcile();

  const sent = useApp.getState().db;
  setSync("saving");
  const { data, error } = await sb
    .from("shop_snapshots")
    .update({ data: sent, version: meta.version + 1, updated_at: new Date().toISOString() })
    .eq("owner_id", uid)
    .eq("version", meta.version)
    .select("version");
  if (error) return fail(error);
  if (!data || data.length === 0) return reconcile();           // someone else saved first (or row vanished)

  const changed = useApp.getState().db !== sent;                // edited again while the request was in flight
  writeMeta({ userId: uid, version: meta.version + 1, dirty: changed });
  if (changed) { setSync("pending"); schedule(); } else markSaved();
}

/** one tick: upload if dirty, otherwise look for newer cloud data */
async function tick(): Promise<void> {
  if (!userId || useCloud.getState().phase !== "ready" || useCloud.getState().sync === "conflict") return;
  const meta = readMeta(userId);
  if (meta?.dirty) return flush();
  return reconcile();
}

function schedule() {
  clearTimeout(debounce);
  debounce = setTimeout(() => { void serial(tick); }, 1500);
}

function onLocalEdit() {
  if (!userId) return;
  const meta = readMeta(userId);
  if (meta) writeMeta({ ...meta, dirty: true });
  if (useCloud.getState().sync === "conflict") return;
  setSync("pending");
  schedule();
}

function startSync() {
  if (poller) clearInterval(poller);
  poller = setInterval(() => { if (document.visibilityState === "visible") void serial(tick); }, 20_000);
  if (listenersOn) return;
  listenersOn = true;
  useApp.subscribe((state, prev) => {
    if (state.db === prev.db || applying || useCloud.getState().phase !== "ready") return;
    onLocalEdit();
  });
  window.addEventListener("online", () => { void serial(tick); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void serial(tick); });
}

function stopSync() {
  clearTimeout(debounce);
  if (poller) clearInterval(poller);
  poller = undefined;
}

function handleSession(session: Session | null) {
  if (!sb) return;
  if (!session) {
    stopSync();
    userId = null;
    useCloud.setState({ phase: "signed-out", sync: "idle", email: null, message: null });
    return;
  }
  if (userId === session.user.id) {                              // token refresh / tab refocus — nothing to redo
    useCloud.setState({ email: session.user.email ?? null });
    return;
  }
  userId = session.user.id;
  useCloud.setState({ phase: "connecting", email: session.user.email ?? null, message: null });
  void serial(reconcile).finally(() => {
    useCloud.setState({ phase: "ready" });
    startSync();
  });
}

/* ------------------------------------------------------------------ */
/* public api                                                          */
/* ------------------------------------------------------------------ */

/** call once at startup */
export function initCloud() {
  if (!sb || started) return;
  started = true;
  // NOTE: never await other Supabase calls inside this callback (supabase-js would deadlock) → defer.
  sb.auth.onAuthStateChange((_event, session) => { setTimeout(() => handleSession(session), 0); });
}

export async function cloudSignIn(email: string, password: string): Promise<string | null> {
  if (!sb) return "Cloud is not configured.";
  const rl = checkLoginRateLimit("cloud_login");
  if (rl.blocked) return `Too many failed attempts. Please wait ${rl.remainingSeconds}s before trying again.`;
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (!error) {
    clearLoginFailures("cloud_login");
    return null;
  }
  const failInfo = recordLoginFailure("cloud_login");
  if (/invalid login/i.test(error.message)) {
    return failInfo.locked
      ? `Wrong email or password. Too many attempts — locked for ${failInfo.remainingSeconds}s.`
      : "Wrong email or password.";
  }
  if (/email not confirmed/i.test(error.message)) return "This email is not confirmed yet — confirm it in Supabase → Authentication → Users.";
  if (/failed to fetch|network/i.test(error.message)) return "Can't reach Supabase. Check your internet connection and the project URL.";
  return error.message;
}

export async function cloudSignOut() {
  if (!sb) return;
  try { await serial(async () => { if (userId && readMeta(userId)?.dirty) await flush(); }); } catch { /* best effort */ }
  await sb.auth.signOut();
  useApp.getState().logout();
}

/** manual "Sync now" button */
export function syncNow() { return serial(async () => { if (userId) await tick(); }); }

/** conflict resolution: take the cloud copy (this device's old data is stashed first) */
export function keepCloudCopy() {
  return serial(async () => {
    if (!userId) return;
    setSync("saving");
    await applyRemote(userId);
  });
}

/** conflict resolution: overwrite the cloud with this device's data */
export function keepThisDevice() {
  return serial(async () => {
    if (!sb || !userId) return;
    const uid = userId;
    setSync("saving");
    const { data: head, error } = await sb.from("shop_snapshots").select("version").eq("owner_id", uid).maybeSingle();
    if (error) return fail(error);
    const local = useApp.getState().db;
    if (!head) {
      const { error: e2 } = await sb.from("shop_snapshots").insert({ owner_id: uid, data: local, version: 1 });
      if (e2) return fail(e2);
      writeMeta({ userId: uid, version: 1, dirty: useApp.getState().db !== local });
    } else {
      const v = Number(head.version);
      const { data, error: e3 } = await sb.from("shop_snapshots")
        .update({ data: local, version: v + 1, updated_at: new Date().toISOString() })
        .eq("owner_id", uid).eq("version", v).select("version");
      if (e3) return fail(e3);
      if (!data || data.length === 0) return conflict(null);   // changed again while we were choosing
      writeMeta({ userId: uid, version: v + 1, dirty: useApp.getState().db !== local });
    }
    markSaved();
  });
}

/** counts shown in the conflict dialog so the owner can pick the right copy */
export interface DbSummary { customers: number; milkEntries: number; payments: number; lastActivity: string | null }
export const summarize = (db: DB): DbSummary => ({
  customers: db.customers.length,
  milkEntries: db.milkEntries.length,
  payments: db.payments.length,
  lastActivity: db.audit?.[0]?.at ?? null,
});
export async function fetchRemoteSummary(): Promise<DbSummary | null> {
  if (!sb || !userId) return null;
  const { data, error } = await sb.from("shop_snapshots").select("data").eq("owner_id", userId).maybeSingle();
  if (error || !data || !looksLikeDb(data.data)) return null;
  return summarize(data.data);
}

export interface CloudHistoryItem {
  id: number;
  version: number;
  savedAt: string;
  summary: DbSummary;
}

export async function listCloudHistory(): Promise<{ items: CloudHistoryItem[]; error: string | null }> {
  if (!sb || !userId) return { items: [], error: "Cloud is not connected." };
  const { data, error } = await sb
    .from("shop_snapshot_history")
    .select("id, version, saved_at, data")
    .eq("owner_id", userId)
    .order("saved_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(20);
  if (error) return { items: [], error: error.message };
  const items: CloudHistoryItem[] = (data ?? [])
    .filter((row) => looksLikeDb(row.data))
    .map((row) => ({
      id: Number(row.id),
      version: Number(row.version),
      savedAt: String(row.saved_at),
      summary: summarize(row.data as DB),
    }));
  return { items, error: null };
}

export async function restoreCloudVersion(historyId: number): Promise<string | null> {
  return serial(async () => {
    if (!sb || !userId) return "Cloud is not connected.";
    const uid = userId;
    const { data: row, error } = await sb
      .from("shop_snapshot_history")
      .select("id, data")
      .eq("owner_id", uid)
      .eq("id", historyId)
      .maybeSingle();
    if (error) return error.message;
    if (!row || !looksLikeDb(row.data)) return "Selected snapshot could not be loaded.";

    const { data: head, error: eHead } = await sb
      .from("shop_snapshots")
      .select("version")
      .eq("owner_id", uid)
      .maybeSingle();
    if (eHead) return eHead.message;

    const restored = normalizeDb(row.data as DB);
    stashLocal();
    setSync("saving");
    if (!head) {
      const { error: eIns } = await sb.from("shop_snapshots").insert({ owner_id: uid, data: restored, version: 1 });
      if (eIns) { fail(eIns); return eIns.message; }
      applying = true;
      try { useApp.setState({ db: restored }); } finally { applying = false; }
      writeMeta({ userId: uid, version: 1, dirty: false });
    } else {
      const nextV = Number(head.version) + 1;
      const { data: upd, error: eUpd } = await sb
        .from("shop_snapshots")
        .update({ data: restored, version: nextV, updated_at: new Date().toISOString() })
        .eq("owner_id", uid)
        .eq("version", Number(head.version))
        .select("version");
      if (eUpd) { fail(eUpd); return eUpd.message; }
      if (!upd || upd.length === 0) { conflict(null); return "Cloud changed while restoring — resolve conflict first."; }
      applying = true;
      try { useApp.setState({ db: restored }); } finally { applying = false; }
      writeMeta({ userId: uid, version: nextV, dirty: false });
    }
    markSaved();
    return null;
  });
}
