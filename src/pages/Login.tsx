import { useState } from "react";
import { Milk, ArrowRight, ShieldCheck, UserRound, KeyRound, PhoneCall, Send, Eye, EyeOff, Sun, Moon, Lock, CheckCircle2, TrendingUp, Users, Loader2 } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { Btn, Field, Badge } from "../components/ui";
import FluxLines from "../components/FluxLines";
import CrystalizedBall from "../components/reactbits/CrystalizedBall";
import { inr } from "../lib/format";
import { salesOn, customerBalance, todayISO, monthNow, monthLabel } from "../lib/calc";

const DEMO = [
  { label: "Owner", role: "Full access", u: "admin", p: "admin123" },
  { label: "Manager", role: "Operations", u: "manager", p: "manager123" },
  { label: "Cashier", role: "Billing & POS", u: "cashier", p: "cashier123" },
  { label: "Milk Staff", role: "Daily sheet", u: "milk", p: "milk123" },
  { label: "Customer", role: "Read-only", u: "9822012345", p: "ahmed123" },
];

export default function Login() {
  const db = useDb();
  const { login, requestAccess, toast, theme, toggleTheme } = useApp();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showReq, setShowReq] = useState(false);
  const [rn, setRn] = useState("");
  const [rm, setRm] = useState("");
  const [busy, setBusy] = useState(false);

  const today = salesOn(db, todayISO());
  const topDue = [...db.customers].map((c) => ({ c, b: customerBalance(db, c.id) })).sort((a, b) => b.b - a.b)[0];
  const monthSales = db.milkEntries.filter((e) => e.date.startsWith(monthNow()) && !e.absent).reduce((s, e) => s + e.amount, 0)
    + db.purchases.filter((p) => p.date.startsWith(monthNow())).reduce((s, p) => s + p.amount, 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setTimeout(() => {
      const r = login(username, password);
      if (r) setErr(r);
      setBusy(false);
    }, 380);
  };

  return (
    <div className="min-h-screen ambient flex">
      {/* brand panel */}
      <div className="hidden lg:flex flex-col w-[46%] xl:w-[44%] bg-pine-950 text-white relative overflow-hidden p-10 xl:p-14 border-r border-white/10">
        <div className="absolute inset-0">
          <FluxLines
            colors={["#051d15", "#1f7350", "#e0a93e"]}
            speed={0.55}
            scale={2.3}
            turbulence={1.35}
            fluidity={1.6}
            cursorStrength={1.25}
            cursorRadius={0.4}
            opacity={0.95}
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-pine-950/35 via-transparent to-pine-950/65 pointer-events-none" />
        <div className="relative z-10 flex flex-col h-full">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-cream-500 text-pine-950 flex items-center justify-center shadow-lg shadow-pine-950/50"><Milk size={22} /></span>
              <div>
                <h1 className="font-display font-bold text-xl leading-none tracking-tight">ShopKhata</h1>
                <p className="text-pine-300 text-xs mt-1">{db.settings.shopName}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <CrystalizedBall size={38} speed={0.7} />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/8 border border-white/12 text-[11px] font-medium text-pine-200">
                <Lock size={11} className="text-cream-400" /> Ledger v2
              </span>
            </div>
          </div>

          <div className="mt-12">
            <h2 className="font-display font-bold text-[34px] xl:text-[40px] leading-[1.08] tracking-tight max-w-md">
              Your store's complete ledger, <span className="text-cream-400">built for clarity.</span>
            </h2>
            <p className="text-pine-200/85 text-[14px] mt-4 max-w-md leading-relaxed">
              Manage daily milk sheets, customer credit accounts, monthly invoices, staff payroll, supplier payables, and daily cash reconciliation in one unified workspace.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-2 gap-3.5 max-w-md">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4 backdrop-blur-xs">
              <div className="flex items-center justify-between text-pine-300">
                <p className="text-[10.5px] font-semibold uppercase tracking-widest">Today's Sales</p>
                <TrendingUp size={13} className="text-cream-400" />
              </div>
              <p className="num font-display font-bold text-2xl mt-1.5">{inr(today.total)}</p>
              <p className="text-[11px] text-pine-300 mt-1">{db.milkEntries.filter((e) => e.date === todayISO() && !e.absent).length} milk · {db.payments.filter((p) => p.date === todayISO()).length} payments</p>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-4 backdrop-blur-xs">
              <div className="flex items-center justify-between text-pine-300">
                <p className="text-[10.5px] font-semibold uppercase tracking-widest">{monthLabel(monthNow())}</p>
                <Users size={13} className="text-emerald-300" />
              </div>
              <p className="num font-display font-bold text-2xl mt-1.5">{inr(monthSales)}</p>
              <p className="text-[11px] text-pine-300 mt-1">{db.customers.filter((c) => c.active).length} active accounts</p>
            </div>
          </div>

          {topDue && topDue.b > 0 && (
            <div className="mt-3.5 max-w-md rounded-xl bg-cream-500/10 border border-cream-500/25 px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-widest text-cream-400">Highest Receivable</p>
                <p className="font-semibold text-sm mt-0.5">{topDue.c.name}</p>
              </div>
              <p className="num font-display font-bold text-xl text-cream-400">{inr(topDue.b)}</p>
            </div>
          )}

          <div className="mt-auto pt-10 border-t border-white/10 grid grid-cols-2 gap-3 text-[11.5px] text-pine-300 max-w-md">
            <span className="flex items-center gap-1.5"><ShieldCheck size={13} className="text-emerald-400 shrink-0" /> Role-based permissions</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 size={13} className="text-emerald-400 shrink-0" /> Immutable audit trail</span>
          </div>
        </div>
      </div>

      {/* form panel */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <FluxLines
            lightMode={theme === "light"}
            colors={theme === "dark" ? ["#0b110e", "#1f7350", "#e0a93e"] : ["#f4f6f4", "#1f7350", "#c4882a"]}
            speed={0.38}
            scale={2.6}
            opacity={theme === "dark" ? 0.35 : 0.25}
          />
        </div>
        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="absolute top-5 right-5 z-10 p-2.5 rounded-[10px] border border-line dark:border-dline bg-card dark:bg-dcard hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors"
          title="Toggle dark mode"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="w-full max-w-[420px] anim-rise relative z-10">
          <div className="lg:hidden flex items-center gap-3 mb-7">
            <span className="w-10 h-10 rounded-xl bg-pine-800 text-cream-400 flex items-center justify-center shadow-sm"><Milk size={20} /></span>
            <div>
              <h1 className="font-display font-bold text-lg leading-none">ShopKhata</h1>
              <p className="text-mute dark:text-dmute text-xs mt-0.5">{db.settings.shopName}</p>
            </div>
          </div>

          <div className="card p-6 sm:p-7">
            <div>
              <h2 className="font-display font-bold text-[22px] tracking-tight">Sign in to workspace</h2>
              <p className="text-[13px] text-mute dark:text-dmute mt-1">Enter your staff credentials or customer portal login.</p>
            </div>

            <form onSubmit={submit} className="mt-5 space-y-4">
              <Field label="Username or mobile number">
                <div className="relative">
                  <UserRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                  <input className="inp pl-9" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. admin or 9822012345" autoFocus />
                </div>
              </Field>
              <Field label="Password">
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                  <input type={showPwd ? "text" : "password"} className="inp pl-9 pr-10" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
                  <button
                    type="button"
                    onClick={() => setShowPwd((v) => !v)}
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-mute hover:text-ink dark:hover:text-dink"
                  >
                    {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </Field>
              {err && (
                <p className="text-[12.5px] font-medium text-bad-600 bg-bad-100/90 dark:bg-bad-500/15 dark:text-red-300 border border-bad-500/20 rounded-[10px] px-3 py-2 anim-pop">
                  {err}
                </p>
              )}
              <Btn type="submit" className="w-full !py-2.5" disabled={busy}>
                {busy ? <><Loader2 size={15} className="animate-spin" /> Verifying credentials…</> : <>Sign in <ArrowRight size={15} /></>}
              </Btn>
            </form>

            <div className="mt-5 pt-4 border-t border-line dark:border-dline">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-mute dark:text-dmute">Quick Demo Accounts</span>
                <Badge tone="neutral">1-click fill</Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {DEMO.map((d) => {
                  const active = username === d.u && password === d.p;
                  return (
                    <button
                      type="button"
                      key={d.u}
                      onClick={() => { setUsername(d.u); setPassword(d.p); setErr(null); }}
                      className={`text-left px-2.5 py-1.5 rounded-[9px] border transition-all cursor-pointer ${
                        active
                          ? "border-pine-500 bg-pine-50 dark:bg-pine-900/35 dark:border-pine-500"
                          : "border-line dark:border-dline hover:border-pine-300 hover:bg-pine-50/50 dark:hover:bg-dcard2"
                      }`}
                    >
                      <span className="block text-[11.5px] font-semibold text-ink dark:text-dink leading-tight">{d.label}</span>
                      <span className="block text-[10px] text-mute dark:text-dmute mt-0.5">{d.role}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4">
            {!showReq ? (
              <div className="text-center">
                <button onClick={() => setShowReq(true)} className="text-[12.5px] font-semibold text-pine-700 dark:text-pine-300 hover:underline inline-flex items-center gap-1.5">
                  <PhoneCall size={13} /> Customer? Request read-only portal access
                </button>
              </div>
            ) : (
              <div className="card p-4 anim-pop">
                <p className="font-display font-semibold text-sm flex items-center gap-1.5"><Send size={14} className="text-pine-600" /> Request Portal Access</p>
                <p className="text-xs text-mute dark:text-dmute mt-1">Your account will be linked by the shop owner before you can view bills and payment history.</p>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <input className="inp" placeholder="Full name" value={rn} onChange={(e) => setRn(e.target.value)} />
                  <input className="inp" placeholder="10-digit mobile" value={rm} onChange={(e) => setRm(e.target.value.replace(/\D/g, "").slice(0, 10))} />
                </div>
                <div className="flex justify-end gap-2 mt-3">
                  <Btn size="sm" variant="ghost" onClick={() => setShowReq(false)}>Cancel</Btn>
                  <Btn size="sm" onClick={() => {
                    if (rn.trim().length < 3 || rm.length !== 10) { toast("Enter your full name and a 10-digit mobile number", "bad"); return; }
                    const r = requestAccess(rn.trim(), rm);
                    if (r) toast(r, "warn");
                    else { toast("Request submitted. The shop owner will approve it shortly.", "ok"); setShowReq(false); setRn(""); setRm(""); }
                  }}>Submit Request</Btn>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
