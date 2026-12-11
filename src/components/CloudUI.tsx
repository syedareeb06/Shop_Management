import { useEffect, useState } from "react";
import { Cloud, CloudOff, UploadCloud, CheckCircle2, Loader2, AlertTriangle, RefreshCw, LogOut, Milk, Sun, Moon } from "lucide-react";
import { useApp } from "../lib/store";
import {
  useCloud, cloudSignIn, cloudSignOut, syncNow, keepCloudCopy, keepThisDevice,
  summarize, fetchRemoteSummary, type DbSummary, type SyncState,
} from "../lib/cloud";
import { Btn, Card, CardHead, Field, cx, LangSelect } from "./ui";
import { useT } from "../lib/i18n";
import ElectricBorder from "./reactbits/ElectricBorder";
import PageBackground from "./PageBackground";

const LABEL: Record<SyncState, string> = {
  idle: "Connected",
  pending: "Saving soon…",
  saving: "Saving…",
  saved: "Saved to cloud",
  offline: "Offline",
  error: "Sync problem",
  conflict: "Needs attention",
};

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");

/* ---------- full-screen sign-in shown before the app when cloud is configured ---------- */
export function CloudGate({ connecting }: { connecting: boolean }) {
  const { theme, toggleTheme } = useApp();
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(await cloudSignIn(email, password));
    setBusy(false);
  };

  return (
    <div className="min-h-screen ambient flex items-center justify-center p-5 relative">
      <PageBackground variant="rings" theme={theme} />
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <LangSelect className="backdrop-blur-md shadow-sm !py-2" />
        <button
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          title="Toggle dark mode"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-line dark:border-dline bg-card/90 dark:bg-dcard/90 backdrop-blur-md text-xs font-semibold hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors shadow-sm cursor-pointer"
        >
          {theme === "dark" ? <Sun size={15} className="text-cream-400" /> : <Moon size={15} className="text-pine-700" />}
          <span>{theme === "dark" ? t("Light mode") : t("Dark mode")}</span>
        </button>
      </div>
      <ElectricBorder color="#1f7350" glowColor="#e0a93e" intensity={0.7} chaos={0.45} speed={0.8} borderRadius={16} className="w-full max-w-sm relative z-10">
      <div className="card w-full p-6 anim-rise">
        <div className="flex items-center gap-3 mb-5">
          <span className="w-10 h-10 rounded-xl bg-pine-600 text-white flex items-center justify-center"><Milk size={20} /></span>
          <div>
            <h1 className="font-display font-bold text-lg leading-none">ShopKhata</h1>
            <p className="text-xs text-mute dark:text-dmute mt-1">Connect to your shop's cloud</p>
          </div>
        </div>

        {connecting ? (
          <div className="flex items-center gap-2.5 py-6 text-sm"><Loader2 size={16} className="animate-spin" /> Loading your shop data…</div>
        ) : (
          <form onSubmit={submit} className="space-y-3.5">
            <Field label="Cloud account email">
              <input className="inp" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label={t("Password")}>
              <input className="inp" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {err && <p className="text-xs text-bad-600 font-medium">{err}</p>}
            <Btn type="submit" className="w-full justify-center" disabled={busy}>{busy ? "Signing in…" : t("Connect Cloud")}</Btn>
            <p className="text-[11.5px] text-mute dark:text-dmute leading-relaxed">
              This is the shop's Supabase account (created once in Supabase → Authentication → Users), not a ShopKhata staff login. After connecting, the usual login appears.
            </p>
          </form>
        )}
      </div>
      </ElectricBorder>
    </div>
  );
}

/* ---------- blocking dialog when this device and the cloud both have different data ---------- */
export function ConflictPanel() {
  const db = useApp((s) => s.db);
  const remoteAt = useCloud((s) => s.remoteUpdatedAt);
  const [remote, setRemote] = useState<DbSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const local = summarize(db);

  useEffect(() => { void fetchRemoteSummary().then(setRemote); }, []);

  const Col = ({ title, s, extra }: { title: string; s: DbSummary | null; extra?: string }) => (
    <div className="flex-1 rounded-xl border border-line dark:border-dline p-3.5 text-[13px]">
      <p className="font-semibold mb-2">{title}</p>
      {s ? (
        <ul className="space-y-1 text-mute dark:text-dmute">
          <li><b className="text-ink dark:text-dink num">{s.customers}</b> customers</li>
          <li><b className="text-ink dark:text-dink num">{s.milkEntries}</b> milk entries</li>
          <li><b className="text-ink dark:text-dink num">{s.payments}</b> payments</li>
          <li>Last activity: {s.lastActivity ?? "—"}</li>
          {extra && <li>{extra}</li>}
        </ul>
      ) : <p className="text-mute">Loading…</p>}
    </div>
  );

  const run = async (fn: () => Promise<unknown>) => { setBusy(true); await fn(); setBusy(false); };

  return (
    <div className="fixed inset-0 z-[100] bg-black/55 flex items-center justify-center p-4">
      <div className="card w-full max-w-lg p-5 anim-pop">
        <div className="flex items-start gap-3">
          <span className="p-2 rounded-xl bg-warn-500/15 text-warn-600"><AlertTriangle size={18} /></span>
          <div>
            <h2 className="font-display font-bold text-base">Two different copies of your data</h2>
            <p className="text-[12.5px] text-mute dark:text-dmute mt-1 leading-relaxed">
              This device and the cloud both contain changes the other doesn't have. Pick the copy to keep — the other one is replaced.
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <Col title="This device" s={local} />
          <Col title="Cloud" s={remote} extra={`Saved: ${when(remoteAt)}`} />
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 mt-4">
          <Btn className="flex-1 justify-center" disabled={busy} onClick={() => run(keepCloudCopy)}>Use the cloud copy</Btn>
          <Btn variant="outline" className="flex-1 justify-center" disabled={busy} onClick={() => run(keepThisDevice)}>Overwrite cloud with this device</Btn>
        </div>
        <p className="text-[11px] text-mute dark:text-dmute mt-3">
          If you choose the cloud copy, this device's current data is kept once as a safety backup in the browser.
        </p>
      </div>
    </div>
  );
}

/* ---------- small status chip for the top bar ---------- */
export function CloudBadge() {
  const { phase, sync } = useCloud();
  if (phase !== "ready") return null;
  const Icon = sync === "offline" ? CloudOff : sync === "saving" || sync === "pending" ? UploadCloud : sync === "error" || sync === "conflict" ? AlertTriangle : Cloud;
  const tone = sync === "error" || sync === "conflict" ? "text-bad-600" : sync === "offline" || sync === "pending" || sync === "saving" ? "text-warn-600" : "text-ok-600";
  return (
    <span title={LABEL[sync]} className={cx("hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg", tone)}>
      <Icon size={14} /> {LABEL[sync]}
    </span>
  );
}

/* ---------- card for the Settings page ---------- */
export function CloudCard() {
  const { phase, sync, email, lastSyncedAt, message } = useCloud();
  const [busy, setBusy] = useState(false);
  const toast = useApp((s) => s.toast);

  if (phase === "off") {
    return (
      <Card>
        <CardHead title="Cloud storage (Supabase)" sub="Not connected — data lives only in this browser" right={<CloudOff size={16} className="text-mute" />} />
        <p className="px-4 pb-4 text-[12px] text-mute dark:text-dmute leading-relaxed">
          To turn it on, set <span className="num">VITE_SUPABASE_URL</span> and <span className="num">VITE_SUPABASE_ANON_KEY</span> (see <span className="num">.env.example</span>), run <span className="num">supabase/migrations/002_cloud_sync.sql</span>, and rebuild.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <CardHead
        title="Cloud storage (Supabase)"
        sub={email ? `Signed in as ${email}` : "Not signed in"}
        right={sync === "saved" || sync === "idle" ? <CheckCircle2 size={16} className="text-ok-600" /> : <Cloud size={16} className="text-mute" />}
      />
      <div className="px-4 pb-4 space-y-3">
        <div className="text-[12.5px] space-y-1">
          <p><span className="text-mute dark:text-dmute">Status:</span> <b>{LABEL[sync]}</b></p>
          <p><span className="text-mute dark:text-dmute">Last synced:</span> {when(lastSyncedAt)}</p>
          {message && <p className="text-warn-600 font-medium">{message}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn size="sm" disabled={busy} onClick={async () => { setBusy(true); await syncNow(); setBusy(false); toast("Sync finished", "info"); }}>
            <RefreshCw size={13} /> Sync now
          </Btn>
          <Btn size="sm" variant="outline" onClick={() => void cloudSignOut()}><LogOut size={13} /> Disconnect this device</Btn>
        </div>
        <p className="text-[11.5px] text-mute dark:text-dmute leading-relaxed">
          Every change is saved here automatically a moment after you make it, and other signed-in devices pick it up within about 20 seconds.
        </p>
      </div>
    </Card>
  );
}
