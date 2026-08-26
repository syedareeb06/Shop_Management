import { useState } from "react";
import { Milk, ArrowRight, ShieldCheck, UserRound, KeyRound, PhoneCall, Send } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { Btn, Field, Badge } from "../components/ui";
import { inr, fmtDate } from "../lib/format";
import { salesOn, customerBalance, todayISO, monthNow, monthLabel } from "../lib/calc";

const DEMO = [
  { label: "Owner", u: "admin", p: "admin123" },
  { label: "Manager", u: "manager", p: "manager123" },
  { label: "Cashier", u: "cashier", p: "cashier123" },
  { label: "Milk staff", u: "milk", p: "milk123" },
  { label: "Customer (Ahmed)", u: "9822012345", p: "ahmed123" },
];

export default function Login() {
  const db = useDb();
  const { login, requestAccess, toast } = useApp();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [showReq, setShowReq] = useState(false);
  const [rn, setRn] = useState(""); const [rm, setRm] = useState("");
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
      setErr(r);
      setBusy(false);
    }, 350);
  };

  return (
    <div className="min-h-screen ambient flex">
      {/* brand panel */}
      <div className="hidden lg:flex flex-col w-[46%] xl:w-[42%] bg-pine-800 dark:bg-pine-950 text-white relative overflow-hidden p-10 xl:p-14">
        <div className="absolute inset-0 ledger-lines opacity-40" />
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-pine-600/30 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-cream-500/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-cream-500 text-pine-950 flex items-center justify-center shadow-lg shadow-pine-950/40"><Milk size={22} /></span>
            <div>
              <h1 className="font-display font-bold text-xl leading-none">ShopKhata</h1>
              <p className="text-pine-200 text-xs mt-1">{db.settings.shopName}</p>
            </div>
          </div>
          <h2 className="font-display font-bold text-[34px] xl:text-[42px] leading-[1.08] mt-12 max-w-md">
            Your shop's entire ledger, <span className="text-cream-400">one khata.</span>
          </h2>
          <p className="text-pine-200/90 text-sm mt-4 max-w-sm leading-relaxed">
            Milk sheets, customer credit, monthly bills, salaries, suppliers and daily cash — all in one place, safe and backed up.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-3 max-w-md">
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              <p className="text-[11px] uppercase tracking-widest text-pine-300">Today's sales</p>
              <p className="num font-display font-bold text-2xl mt-1">{inr(today.total)}</p>
              <p className="text-[11px] text-pine-300 mt-1">{db.milkEntries.filter((e) => e.date === todayISO() && !e.absent).length} milk entries · {db.payments.filter((p) => p.date === todayISO()).length} payments</p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              <p className="text-[11px] uppercase tracking-widest text-pine-300">{monthLabel(monthNow())}</p>
              <p className="num font-display font-bold text-2xl mt-1">{inr(monthSales)}</p>
              <p className="text-[11px] text-pine-300 mt-1">{db.customers.filter((c) => c.active).length} active customers</p>
            </div>
          </div>

          {topDue && topDue.b > 0 && (
            <div className="mt-4 max-w-md rounded-xl bg-cream-500/10 border border-cream-500/25 p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-cream-400">Highest pending</p>
                <p className="font-semibold text-sm mt-0.5">{topDue.c.name}</p>
              </div>
              <p className="num font-display font-bold text-xl text-cream-400">{inr(topDue.b)}</p>
            </div>
          )}

          <div className="mt-auto pt-10 flex items-center gap-2 text-[11px] text-pine-300">
            <ShieldCheck size={13} /> Role-based access · customer data is read-only & isolated
          </div>
        </div>
      </div>

      {/* form panel */}
      <div className="flex-1 flex items-center justify-center p-6 relative">
        <div className="w-full max-w-[400px] anim-rise">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <span className="w-10 h-10 rounded-xl bg-pine-700 text-cream-400 flex items-center justify-center"><Milk size={20} /></span>
            <div>
              <h1 className="font-display font-bold text-lg leading-none">ShopKhata</h1>
              <p className="text-mute text-xs mt-0.5">{db.settings.shopName}</p>
            </div>
          </div>

          <h2 className="font-display font-bold text-2xl">Sign in to your shop</h2>
          <p className="text-sm text-mute dark:text-dmute mt-1">Staff and customers use their own secure login.</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Username or mobile number">
              <div className="relative">
                <UserRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input className="inp pl-9" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. admin or 9822012345" autoFocus />
              </div>
            </Field>
            <Field label="Password">
              <div className="relative">
                <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input type="password" className="inp pl-9" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
            </Field>
            {err && <p className="text-[13px] font-medium text-bad-600 bg-bad-100 dark:bg-bad-500/15 dark:text-red-300 rounded-lg px-3 py-2 anim-pop">{err}</p>}
            <Btn type="submit" className="w-full !py-2.5" disabled={busy}>
              {busy ? "Checking…" : <>Sign in <ArrowRight size={15} /></>}
            </Btn>
          </form>

          <div className="mt-5">
            <p className="lbl !mb-2">Demo accounts — tap to fill</p>
            <div className="flex flex-wrap gap-1.5">
              {DEMO.map((d) => (
                <button key={d.u} onClick={() => { setUsername(d.u); setPassword(d.p); setErr(null); }}
                  className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border border-line dark:border-dline hover:border-pine-400 hover:bg-pine-50 dark:hover:bg-dcard2 transition-all">
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-line dark:border-dline">
            {!showReq ? (
              <button onClick={() => setShowReq(true)} className="text-[13px] font-semibold text-pine-600 dark:text-pine-300 hover:underline flex items-center gap-1.5">
                <PhoneCall size={14} /> I'm a customer — request portal access
              </button>
            ) : (
              <div className="card p-4 anim-pop">
                <p className="font-display font-semibold text-sm flex items-center gap-1.5"><Send size={14} className="text-pine-600" /> Request read-only access</p>
                <p className="text-xs text-mute dark:text-dmute mt-1">The owner will verify and link your account before you can view your bill & history.</p>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <input className="inp" placeholder="Your name" value={rn} onChange={(e) => setRn(e.target.value)} />
                  <input className="inp" placeholder="Mobile (10 digits)" value={rm} onChange={(e) => setRm(e.target.value.replace(/\D/g, "").slice(0, 10))} />
                </div>
                <div className="flex gap-2 mt-3">
                  <Btn size="sm" onClick={() => {
                    if (rn.trim().length < 3 || rm.length !== 10) { toast("Enter your name and a 10-digit mobile", "bad"); return; }
                    const r = requestAccess(rn.trim(), rm);
                    if (r) toast(r, "warn");
                    else { toast("Request sent! The shop owner will approve it soon.", "ok"); setShowReq(false); setRn(""); setRm(""); }
                  }}>Send request</Btn>
                  <Btn size="sm" variant="ghost" onClick={() => setShowReq(false)}>Cancel</Btn>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
