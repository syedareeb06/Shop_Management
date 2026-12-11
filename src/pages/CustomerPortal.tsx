import { useMemo, useState } from "react";
import { Home, Milk as MilkIcon, ShoppingCart, Wallet, Receipt, History, UserRound, LogOut, Sun, Moon, ShieldCheck, MessageCircle, Info, FileText, MapPin, ExternalLink } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { Card, Badge, StatusBadge, MonthNav, Avatar, TableWrap, EmptyState, Toasts, Modal, cx, LangSelect } from "../components/ui";
import { useT } from "../lib/i18n";
import { BillModal } from "../components/docmodals";
import FluxLines from "../components/FluxLines";
import PageBackground from "../components/PageBackground";
import { AboutSection, TermsSection, BILAL_DAIRY_MAPS_URL } from "./InfoPages";
import ElectricBorder from "../components/reactbits/ElectricBorder";
import AnimatedContent from "../components/reactbits/AnimatedContent";
import ReflectiveCard from "../components/reactbits/ReflectiveCard";
import ScrollStack from "../components/reactbits/ScrollStack";
import AnimatedList from "../components/reactbits/AnimatedList";
import { inr, qty, fmtDateFull, waLink, reminderMessage, METHOD_LABEL } from "../lib/format";
import { customerBalance, monthSummary, monthNow, monthLabel, todayISO, billLive, shiftDate } from "../lib/calc";
import type { Bill } from "../lib/types";

const NAV = [
  { id: "home", label: "Dashboard", icon: Home },
  { id: "milk", label: "Milk", icon: MilkIcon },
  { id: "buys", label: "Purchases", icon: ShoppingCart },
  { id: "pays", label: "Payments", icon: Wallet },
  { id: "bills", label: "Bills", icon: Receipt },
  { id: "history", label: "History", icon: History },
  { id: "profile", label: "Profile", icon: UserRound },
];

export default function CustomerPortal() {
  const db = useDb();
  const { logout, currentUser, theme, toggleTheme } = useApp();
  const { t } = useT();
  const user = currentUser();
  const c = db.customers.find((x) => x.id === user?.customerId);
  const [tab, setTab] = useState("home");
  const [month, setMonth] = useState(monthNow());
  const [viewBill, setViewBill] = useState<Bill | null>(null);
  const [infoModal, setInfoModal] = useState<"about" | "terms" | null>(null);

  const data = useMemo(() => {
    if (!c) return null;
    const balance = customerBalance(db, c.id);
    const ms = monthSummary(db, c.id, monthNow());
    const prevMs = monthSummary(db, c.id, month);
    const payments = db.payments.filter((p) => p.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const purchases = db.purchases.filter((p) => p.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const charges = db.otherCharges.filter((o) => o.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const bills = db.bills.filter((b) => b.customerId === c.id).sort((a, b) => b.month.localeCompare(b.month));
    const milkMonth = db.milkEntries.filter((e) => e.customerId === c.id && e.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
    type Ev = { date: string; desc: string; debit: number; credit: number };
    const history: Ev[] = [
      ...db.milkEntries.filter((e) => e.customerId === c.id && !e.absent).map((e) => ({ date: e.date, desc: `Milk ${e.qty} L × ₹${e.rate}`, debit: e.amount, credit: 0 })),
      ...purchases.map((p) => ({ date: p.date, desc: `${p.productName} — ${p.qty} ${p.unit}`, debit: p.amount, credit: 0 })),
      ...charges.map((o) => ({ date: o.date, desc: o.description, debit: o.amount, credit: 0 })),
      ...payments.map((p) => ({ date: p.date, desc: `Payment (${METHOD_LABEL[p.method]})`, debit: 0, credit: p.amount })),
    ].sort((a, b) => b.date.localeCompare(a.date));
    return { balance, ms, prevMs, payments, purchases, charges, bills, milkMonth, history };
  }, [db, c, month]);

  if (!c || !data) {
    return (
      <div className="min-h-screen ambient flex items-center justify-center p-6">
        <div className="card p-8 text-center max-w-sm">
          <ShieldCheck size={28} className="mx-auto text-pine-600" />
          <h1 className="font-display font-bold text-lg mt-3">Account not linked</h1>
          <p className="text-sm text-mute dark:text-dmute mt-1">Your login is not connected to a customer record yet. Please visit the shop to get access.</p>
          <button onClick={logout} className="mt-4 text-sm font-semibold text-pine-600 hover:underline">Sign out</button>
        </div>
      </div>
    );
  }

  const tabs = {
    home: (
      <AnimatedContent trigger="mount" distance={20} duration={0.5} className="space-y-4">
        <ElectricBorder color="#1f7350" glowColor="#e0a93e" intensity={0.65} chaos={0.4} speed={0.8} borderRadius={16}>
        <div className="card overflow-hidden">
          <div className="bg-[#070b09] text-white p-6 relative overflow-hidden">
            <div className="absolute inset-0">
              <FluxLines
                colors={["#ffffff", "#ffffff", "#ffffff"]}
                speed={0.45}
                scale={1.8}
                opacity={0.75}
              />
            </div>
            <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] uppercase tracking-[.14em] text-pine-300 font-bold">Account Balance</p>
              <span className={cx("px-2.5 py-0.5 rounded-full text-[11px] font-semibold", data.balance > 0 ? "bg-cream-500/20 text-cream-300 border border-cream-400/25" : "bg-emerald-500/20 text-emerald-300 border border-emerald-400/25")}>
                {data.balance > 0 ? "Payment Due" : "Account Settled"}
              </span>
            </div>
            <p className={cx("num font-display font-bold text-[40px] sm:text-[44px] leading-tight mt-1.5", data.balance > 0 ? "text-cream-400" : "text-emerald-300")}>{inr(data.balance)}</p>
            <p className="text-[12.5px] text-pine-200 mt-1">
              {data.balance > 0 ? `Payable at ${db.settings.shopName}${db.settings.mobile ? ` or via UPI (${db.settings.mobile})` : ""}` : "All dues are cleared. Thank you for your continued business."}
            </p>
            <div className="flex flex-wrap gap-2 mt-4">
              {data.balance > 0 && (
                <a href={waLink(c.mobile, reminderMessage(db.settings, c, data.balance, monthNow()))} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-ok-500 hover:bg-ok-600 text-white text-[13px] font-semibold transition-colors shadow-sm">
                  <MessageCircle size={14} /> Message the shop
                </a>
              )}
              {data.bills[0] && (
                <button onClick={() => setViewBill(data.bills[0])}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[13px] font-semibold transition-colors">
                  <Receipt size={14} /> Latest bill ({monthLabel(data.bills[0].month)})
                </button>
              )}
            </div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-line dark:divide-dline">
            {[
              ["This month total", inr(data.ms.chargesTotal)],
              ["Milk this month", `${qty(data.ms.milkLitres)} L`],
              ["Paid this month", inr(data.ms.paymentsAmount)],
              ["Previous balance", inr(data.ms.previousBalance)],
            ].map(([l, v]) => (
              <div key={l} className="p-3.5 text-center">
                <p className="text-[10.5px] uppercase tracking-widest text-mute font-bold">{l}</p>
                <p className="num font-display font-bold text-[16px] mt-1">{v}</p>
              </div>
            ))}
          </div>
        </div>
        </ElectricBorder>

        <Card>
          <div className="px-4 pt-4 pb-2 flex items-center justify-between">
            <h3 className="font-display font-semibold text-[15px]">Recent activity</h3>
            <Badge tone="info">read-only</Badge>
          </div>
          <div className="px-2 pb-2">
            {data.history.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <AnimatedList
                items={data.history.slice(0, 7)}
                keyExtractor={(_, i) => i}
                renderItem={(h) => (
                  <div className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2">
                    <div className="min-w-0"><p className="text-[13px] font-medium truncate">{h.desc}</p><p className="text-[11px] text-mute num">{fmtDateFull(h.date)}</p></div>
                    <span className={cx("num font-bold text-[13.5px]", h.credit ? "text-ok-600" : "")}>{h.credit ? `+${inr(h.credit)}` : inr(h.debit)}</span>
                  </div>
                )}
              />
            )}
          </div>
        </Card>
      </AnimatedContent>
    ),
    milk: (
      <Card>
        <div className="px-4 pt-4 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="font-display font-semibold text-[15px]">My milk record</h3><p className="text-xs text-mute">{qty(data.prevMs.milkLitres)} L · {data.prevMs.absentDays} absent · {inr(data.prevMs.milkAmount)}</p></div>
          <MonthNav month={month} onChange={setMonth} />
        </div>
        <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="440px">
          <table className="tbl">
            <thead><tr><th>Date</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {data.milkMonth.map((e) => (
                <tr key={e.id}>
                  <td className="num">{fmtDateFull(e.date)} <span className="text-[10.5px] text-mute">{new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short" })}</span></td>
                  <td className="text-right">{e.absent ? <Badge tone="bad">Absent</Badge> : <span className="num font-semibold">{qty(e.qty)} L</span>}</td>
                  <td className="num text-right text-mute">₹{e.rate}/L</td>
                  <td className="num text-right font-semibold">{inr(e.amount)}</td>
                </tr>
              ))}
              {data.milkMonth.length === 0 && <tr><td colSpan={4}><EmptyState title={`No milk entries in ${monthLabel(month)}`} /></td></tr>}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    ),
    buys: (
      <Card>
        <div className="px-4 pt-4 pb-2"><h3 className="font-display font-semibold text-[15px]">My purchases & charges</h3></div>
        <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="460px">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Item</th><th className="text-right">Qty</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {[
                ...data.purchases.map((p) => ({ id: p.id, date: p.date, name: p.productName, q: `${p.qty} ${p.unit} × ₹${p.unitPrice}`, amt: p.amount })),
                ...data.charges.map((o) => ({ id: o.id, date: o.date, name: `⊕ ${o.description}`, q: "charge", amt: o.amount })),
              ].sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
                <tr key={r.id}><td className="num text-xs whitespace-nowrap">{fmtDateFull(r.date)}</td><td className="font-medium">{r.name}</td><td className="num text-right text-mute text-[12px]">{r.q}</td><td className="num text-right font-bold">{inr(r.amt)}</td></tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    ),
    pays: (
      <Card>
        <div className="px-4 pt-4 pb-2 flex items-center justify-between"><h3 className="font-display font-semibold text-[15px]">My payments</h3><Badge tone="ok">{data.payments.length} total</Badge></div>
        <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="460px">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Method</th><th>Ref</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {data.payments.map((p) => (
                <tr key={p.id}><td className="num text-xs">{fmtDateFull(p.date)}</td><td><Badge tone={p.method === "cash" ? "ok" : "info"}>{METHOD_LABEL[p.method]}</Badge></td><td className="num text-xs text-mute">{p.ref || "—"}</td><td className="num text-right font-bold text-ok-600">+{inr(p.amount)}</td></tr>
              ))}
              {data.payments.length === 0 && <tr><td colSpan={4}><EmptyState title="No payments recorded yet" /></td></tr>}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    ),
    bills: (
      <div className="space-y-3">
        {data.bills.length === 0 && <Card><EmptyState title="No bills yet" sub="The shop generates your monthly bill at the start of each month." /></Card>}
        {data.bills.length > 0 && (
          <ScrollStack itemGap={12} stickyTop={124}>
            {data.bills.map((b) => {
              const live = billLive(db, b);
              return (
                <button key={b.id} onClick={() => setViewBill(b)} className="w-full card card-hover p-4 text-left">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="p-2.5 rounded-xl bg-pine-100 text-pine-700 dark:bg-pine-900/50 dark:text-pine-200"><Receipt size={17} /></span>
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-[15px]">{monthLabel(b.month)}</p>
                      <p className="text-[12px] text-mute dark:text-dmute">Milk {b.milkLitres} L · Total {inr(b.total)} · Paid {inr(live.paid)}</p>
                    </div>
                    <div className="text-right">
                      <StatusBadge status={live.status} />
                      <p className={cx("num font-bold text-[16px] mt-1", live.remaining > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600")}>{inr(Math.max(0, live.remaining))}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </ScrollStack>
        )}
      </div>
    ),
    history: (
      <Card>
        <div className="px-4 pt-4 pb-2"><h3 className="font-display font-semibold text-[15px]">Complete history</h3><p className="text-xs text-mute">Everything on your account, newest first</p></div>
        <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="480px">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Particulars</th><th className="text-right">Added (₹)</th><th className="text-right">Paid (₹)</th></tr></thead>
            <tbody>
              {data.history.map((h, i) => (
                <tr key={i}><td className="num text-xs whitespace-nowrap">{fmtDateFull(h.date)}</td><td>{h.desc}</td><td className="num text-right">{h.debit ? inr(h.debit) : ""}</td><td className="num text-right text-ok-600">{h.credit ? inr(h.credit) : ""}</td></tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    ),
    profile: (
      <div className="grid md:grid-cols-[320px_1fr] gap-5 items-start">
        <ReflectiveCard
          name={c.name}
          role={c.defaultMilkQty > 0 ? `Daily Plan: ${c.defaultMilkQty} L/day` : "General Store Member"}
          badge="Bilal Dairy Member"
          status={c.active ? "Active" : "Inactive"}
          statusColor={c.active ? "#22c55e" : "#94a3b8"}
          idLabel="Customer Code & Mobile"
          idValue={`${c.code} · ${c.mobile}`}
          theme={theme}
          tint={theme === "dark" ? "#a7f3d0" : "#ffffff"}
          width={320}
          height={310}
          radius={20}
        />
        <Card className="p-5">
          <div className="flex items-center gap-4">
            <Avatar name={c.name} size={56} />
            <div><h3 className="font-display font-bold text-lg">{c.name}</h3><p className="text-[13px] text-mute num">{c.code} · customer since {fmtDateFull(c.createdAt)}</p></div>
          </div>
          <div className="mt-4 space-y-2.5 text-[13.5px]">
            <div className="flex justify-between py-2 border-b border-line dark:border-dline"><span className="text-mute">Mobile</span><span className="num font-semibold">{c.mobile}</span></div>
            <div className="flex justify-between py-2 border-b border-line dark:border-dline"><span className="text-mute">Address</span><span className="font-medium text-right max-w-[60%]">{c.address || "—"}</span></div>
            <div className="flex justify-between py-2 border-b border-line dark:border-dline"><span className="text-mute">Daily milk plan</span><span className="num font-semibold">{c.defaultMilkQty > 0 ? `${c.defaultMilkQty} L/day` : "—"}</span></div>
            <div className="flex justify-between py-2"><span className="text-mute">Portal access</span><Badge tone="ok">Approved — read only</Badge></div>
          </div>
          <div className="mt-4 rounded-[10px] bg-info-100 dark:bg-info-500/10 text-info-600 dark:text-sky-300 text-[12px] px-3.5 py-3 flex gap-2">
            <ShieldCheck size={15} className="shrink-0 mt-0.5" />
            For your security, this portal is view-only. Milk entries, payments and bills can only be changed by the shop. Spot a mistake? Message us and we'll fix it.
          </div>
        </Card>
      </div>
    ),
  } as Record<string, React.ReactNode>;

  return (
    <div className="min-h-screen ambient flex flex-col relative">
      <PageBackground variant="molten" theme={theme} />
      {/* top bar */}
      <header className="sticky top-0 z-30 bg-paper/85 dark:bg-dpaper/85 backdrop-blur-md border-b border-line dark:border-dline">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center gap-3">
          <span className="w-8 h-8 rounded-[9px] bg-pine-800 text-cream-400 flex items-center justify-center shadow-xs"><MilkIcon size={16} /></span>
          <div className="min-w-0">
            <p className="font-display font-bold text-[14px] leading-none">{db.settings.shopName}</p>
            <p className="text-[11px] text-mute dark:text-dmute mt-0.5">{t("Customer Portal")} · {c.name}</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Badge tone="info" className="hidden sm:inline-flex mr-1">Read-only</Badge>
            <LangSelect />
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              title="Toggle dark mode"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] border border-line dark:border-dline bg-card/85 dark:bg-dcard2/85 text-xs font-semibold hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun size={15} className="text-cream-400" /> : <Moon size={15} className="text-pine-700" />}
              <span className="hidden sm:inline">{theme === "dark" ? t("Light mode") : t("Dark mode")}</span>
            </button>
            <button onClick={logout} className="p-2 rounded-[10px] hover:bg-pine-50 dark:hover:bg-dcard2 text-mute hover:text-ink dark:hover:text-dink" title={t("Sign out")} aria-label={t("Sign out")}><LogOut size={16} /></button>
          </div>
        </div>
      </header>

      {/* bottom nav (mobile) / top pill nav (desktop) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 sm:sticky sm:top-14 sm:z-20 bg-card/95 dark:bg-dcard/95 backdrop-blur-md border-t sm:border-t-0 sm:border-b border-line dark:border-dline">
        <div className="max-w-4xl mx-auto flex overflow-x-auto px-2 py-1.5 gap-1">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => setTab(n.id)}
              className={cx("flex-1 min-w-[64px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 py-1.5 rounded-[10px] text-[10.5px] sm:text-[12.5px] font-semibold transition-all cursor-pointer",
                tab === n.id ? "bg-pine-700 text-white shadow-xs" : "text-inksoft dark:text-dmute hover:bg-pine-50 dark:hover:bg-dcard2")}>
              <n.icon size={15} />
              {t(n.label)}
            </button>
          ))}
        </div>
      </nav>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-6 pb-24 sm:pb-10 relative z-10">
        {tabs[tab]}
        <div className="mt-6 pt-4 border-t border-line dark:border-dline flex flex-wrap items-center justify-between gap-2 text-xs text-mute dark:text-dmute">
          <span className="font-semibold text-inksoft dark:text-dmute">{db.settings.shopName}</span>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => setInfoModal("about")} className="inline-flex items-center gap-1 font-semibold hover:text-pine-700 dark:hover:text-emerald-300 cursor-pointer"><Info size={12} /> {t("About Store")}</button>
            <button onClick={() => setInfoModal("terms")} className="inline-flex items-center gap-1 font-semibold hover:text-pine-700 dark:hover:text-emerald-300 cursor-pointer"><FileText size={12} /> {t("Terms & Policy")}</button>
            <a href={BILAL_DAIRY_MAPS_URL} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-semibold text-pine-700 dark:text-emerald-300 hover:underline"><MapPin size={12} /> BILAL DAIRY on Google <ExternalLink size={10} /></a>
          </div>
        </div>
      </main>

      {viewBill && <BillModal bill={viewBill} customer={c} settings={db.settings} onClose={() => setViewBill(null)} />}
      <Modal
        open={!!infoModal}
        onClose={() => setInfoModal(null)}
        wide
        title={infoModal === "terms" ? "Terms & Conditions — Bilal Dairy" : "About & Contact — Bilal Dairy"}
      >
        {infoModal === "about" ? <AboutSection onOpenTerms={() => setInfoModal("terms")} /> : <TermsSection onOpenAbout={() => setInfoModal("about")} />}
      </Modal>
      <Toasts />
    </div>
  );
}
