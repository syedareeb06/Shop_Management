import { useState } from "react";
import { Milk, ArrowRight, ShieldCheck, UserRound, KeyRound, PhoneCall, Send, Eye, EyeOff, Sun, Moon, Lock, CheckCircle2, TrendingUp, Users, Loader2, Truck, MessageCircle, Wallet, Info, FileText, MapPin, ExternalLink } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { Btn, Field, Modal, LangSelect } from "../components/ui";
import { useT } from "../lib/i18n";
import FluxLines from "../components/FluxLines";
import CrystalizedBall from "../components/reactbits/CrystalizedBall";
import RotatingText from "../components/reactbits/RotatingText";
import CardSwap, { Card as SwapCard } from "../components/reactbits/CardSwap";
import Magnet from "../components/reactbits/Magnet";
import { AboutSection, TermsSection, BILAL_DAIRY_MAPS_URL } from "./InfoPages";
import { inr } from "../lib/format";
import { salesOn, customerBalance, todayISO, monthNow, monthLabel } from "../lib/calc";

export default function Login() {
  const db = useDb();
  const { login, requestAccess, toast, theme, toggleTheme } = useApp();
  const { t } = useT();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showReq, setShowReq] = useState(false);
  const [rn, setRn] = useState("");
  const [rm, setRm] = useState("");
  const [busy, setBusy] = useState(false);
  const [infoModal, setInfoModal] = useState<"about" | "terms" | null>(null);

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
      <div className="hidden lg:flex flex-col w-[46%] xl:w-[44%] bg-[#070b09] text-white relative overflow-hidden p-9 xl:p-12 border-r border-white/10">
        <div className="absolute inset-0">
          <FluxLines
            colors={["#ffffff", "#ffffff", "#ffffff"]}
            speed={0.45}
            scale={1.8}
            turbulence={1.1}
            fluidity={0.12}
            mouseStrength={0.8}
            mouseRadius={0.35}
            glow={0.85}
            opacity={0.52}
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/65 pointer-events-none" />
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
              <CrystalizedBall preset="aurora" theme="dark" size={44} speed={0.75} />
              <Magnet padding={24} magnetStrength={0.2}>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/8 border border-white/12 text-[11px] font-medium text-pine-200">
                  <Lock size={11} className="text-cream-400" /> Ledger v2
                </span>
              </Magnet>
            </div>
          </div>

          <div className="mt-8">
            <h2 className="font-display font-bold text-[32px] xl:text-[38px] leading-[1.12] tracking-tight max-w-md">
              Your store's complete ledger, built for{" "}
              <RotatingText
                texts={["clarity.", "daily milk.", "credit khata.", "instant bills.", "cash tally."]}
                effect="slide"
                highlight
                highlightColor="#e0a93e"
                rotationInterval={2600}
                mainClassName="rounded-lg px-2 py-0.5 text-[0.92em] align-baseline"
              />
            </h2>
            <p className="text-pine-200/85 text-[13.5px] mt-3 max-w-md leading-relaxed">
              Manage daily milk sheets, customer credit accounts, monthly invoices, staff payroll, supplier payables, and daily cash reconciliation in one unified workspace.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 max-w-md">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center justify-between text-pine-300">
                <p className="text-[10.5px] font-semibold uppercase tracking-widest">Today's Sales</p>
                <TrendingUp size={13} className="text-cream-400" />
              </div>
              <p className="num font-display font-bold text-2xl mt-1">{inr(today.total)}</p>
              <p className="text-[11px] text-pine-300 mt-0.5">{db.milkEntries.filter((e) => e.date === todayISO() && !e.absent).length} milk · {db.payments.filter((p) => p.date === todayISO()).length} payments</p>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center justify-between text-pine-300">
                <p className="text-[10.5px] font-semibold uppercase tracking-widest">{monthLabel(monthNow())}</p>
                <Users size={13} className="text-emerald-300" />
              </div>
              <p className="num font-display font-bold text-2xl mt-1">{inr(monthSales)}</p>
              <p className="text-[11px] text-pine-300 mt-0.5">{db.customers.filter((c) => c.active).length} active accounts</p>
            </div>
          </div>

          <div className="mt-5 max-w-md h-[178px] relative">
            <CardSwap width={330} height={134} cardDistance={22} verticalDistance={16} depth={70} visibleCards={3} delay={3600} theme="dark" cardRadius={14}>
              <SwapCard className="p-4 flex flex-col justify-between bg-gradient-to-br from-pine-900 to-pine-950">
                <div className="flex items-center gap-2 text-cream-400 text-xs font-bold uppercase tracking-wider"><Milk size={14} /> Daily Milk Sheet</div>
                <p className="text-[13px] text-pine-100 leading-snug">Per-cell rupee amounts, custom customer rate exceptions &amp; 1–2 day back-entry edits.</p>
              </SwapCard>
              <SwapCard className="p-4 flex flex-col justify-between bg-gradient-to-br from-pine-900 to-pine-950">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-wider"><Truck size={14} /> Supplier Milk Receipts</div>
                <p className="text-[13px] text-pine-100 leading-snug">Log daily Fat %, SNF %, Water %, LRF readings &amp; instant supplier payments.</p>
              </SwapCard>
              <SwapCard className="p-4 flex flex-col justify-between bg-gradient-to-br from-pine-900 to-pine-950">
                <div className="flex items-center gap-2 text-sky-300 text-xs font-bold uppercase tracking-wider"><Wallet size={14} /> Cash Box Reconciliation</div>
                <p className="text-[13px] text-pine-100 leading-snug">Enter manual counter cash &amp; online sales and tally cash left in the box every night.</p>
              </SwapCard>
              <SwapCard className="p-4 flex flex-col justify-between bg-gradient-to-br from-pine-900 to-pine-950">
                <div className="flex items-center gap-2 text-cream-300 text-xs font-bold uppercase tracking-wider"><MessageCircle size={14} /> WhatsApp Checklist</div>
                <p className="text-[13px] text-pine-100 leading-snug">Tick pending customers and send monthly bills &amp; reminders at once in sequence.</p>
              </SwapCard>
            </CardSwap>
          </div>

          {topDue && topDue.b > 0 && (
            <div className="mt-3 max-w-md rounded-xl bg-cream-500/10 border border-cream-500/25 px-4 py-2.5 flex items-center justify-between">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-widest text-cream-400">Highest Receivable</p>
                <p className="font-semibold text-sm mt-0.5">{topDue.c.name}</p>
              </div>
              <p className="num font-display font-bold text-xl text-cream-400">{inr(topDue.b)}</p>
            </div>
          )}

          <div className="mt-auto pt-6 border-t border-white/10 grid grid-cols-2 gap-3 text-[11.5px] text-pine-300 max-w-md">
            <span className="flex items-center gap-1.5"><ShieldCheck size={13} className="text-emerald-400 shrink-0" /> Role-based permissions</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 size={13} className="text-emerald-400 shrink-0" /> Cloud synced ledger</span>
          </div>
        </div>
      </div>

      {/* form panel */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <FluxLines
            lightMode={theme === "light"}
            colors={["#ffffff", "#ffffff", "#ffffff"]}
            speed={0.35}
            scale={2.0}
            glow={0.65}
            opacity={theme === "dark" ? 0.14 : 0.1}
          />
        </div>
        <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
          <LangSelect className="backdrop-blur-md shadow-sm !py-2" />
          <button
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-line dark:border-dline bg-card/90 dark:bg-dcard/90 backdrop-blur-md text-xs font-semibold hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors shadow-sm cursor-pointer"
            title="Toggle dark mode"
          >
            {theme === "dark" ? <Sun size={15} className="text-cream-400" /> : <Moon size={15} className="text-pine-700" />}
            <span>{theme === "dark" ? t("Light mode") : t("Dark mode")}</span>
          </button>
        </div>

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
                  <UserRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none" />
                  <input className="inp pl-10" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. admin or customer mobile" autoFocus />
                </div>
              </Field>
              <Field label={t("Password")}>
                <div className="relative">
                  <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none" />
                  <input type={showPwd ? "text" : "password"} className="inp pl-10 pr-10" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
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
                {busy ? <><Loader2 size={15} className="animate-spin" /> Verifying credentials…</> : <>{t("Sign in")} <ArrowRight size={15} /></>}
              </Btn>
            </form>

            <div className="mt-5 pt-4 border-t border-line dark:border-dline flex items-center justify-between gap-2 text-[11.5px] text-mute dark:text-dmute">
              <span>Owner default: <code className="font-mono text-ink dark:text-dink">admin</code> / <code className="font-mono text-ink dark:text-dink">admin123</code></span>
              <button
                type="button"
                onClick={() => { setUsername("admin"); setPassword("admin123"); setErr(null); }}
                className="text-[11.5px] font-semibold text-pine-700 dark:text-pine-300 hover:underline shrink-0 cursor-pointer"
              >
                Fill owner
              </button>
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

          <div className="mt-6 pt-4 border-t border-line dark:border-dline flex flex-wrap items-center justify-center gap-2 text-[11.5px] text-mute dark:text-dmute">
            <button type="button" onClick={() => setInfoModal("about")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line dark:border-dline hover:bg-pine-50 dark:hover:bg-dcard2 font-semibold cursor-pointer">
              <Info size={12} /> About &amp; Contact
            </button>
            <button type="button" onClick={() => setInfoModal("terms")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line dark:border-dline hover:bg-pine-50 dark:hover:bg-dcard2 font-semibold cursor-pointer">
              <FileText size={12} /> Terms &amp; Conditions
            </button>
            <a href={BILAL_DAIRY_MAPS_URL} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line dark:border-dline hover:bg-pine-50 dark:hover:bg-dcard2 font-semibold text-pine-700 dark:text-emerald-300">
              <MapPin size={12} /> BILAL DAIRY <ExternalLink size={10} />
            </a>
          </div>
        </div>
      </div>

      <Modal
        open={!!infoModal}
        onClose={() => setInfoModal(null)}
        wide
        title={infoModal === "terms" ? "Terms & Conditions — Bilal Dairy" : "About & Contact — Bilal Dairy"}
        sub="Bilal Dairy & General Store · ShopKhata"
      >
        {infoModal === "about" ? <AboutSection onOpenTerms={() => setInfoModal("terms")} /> : <TermsSection onOpenAbout={() => setInfoModal("about")} />}
      </Modal>
    </div>
  );
}
