import { useMemo, useRef } from "react";
import {
  Users, UserPlus, Milk, PackageOpen, Wallet, TrendingUp, TrendingDown, IndianRupee, Banknote,
  Smartphone, Landmark, AlertTriangle, Briefcase, Truck, Flame, ShoppingCart, ArrowUpRight,
  CheckCircle2, Lock, ChevronRight, Info, FileText, MapPin, ExternalLink,
} from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { StatCard, Card, CardHead, Badge, Avatar, Btn } from "../components/ui";
import { SalesChart, MethodDonut, LitreArea } from "../components/charts";
import MagicBento from "../components/reactbits/MagicBento";
import AnimatedList from "../components/reactbits/AnimatedList";
import AnimatedContent from "../components/reactbits/AnimatedContent";
import Crosshair from "../components/reactbits/Crosshair";
import ElectricBorder from "../components/reactbits/ElectricBorder";
import { StoreHighlightsLoop, BILAL_DAIRY_MAPS_URL } from "./InfoPages";
import { inr, qty, fmtDate } from "../lib/format";
import { useT } from "../lib/i18n";
import {
  todayISO, monthNow, salesOn, salesSeries, methodSplit, outstandingByCustomer,
  inventoryValue, lowStock, supplierBalance, salaryStatus, pnl, monthLabel, dayCash,
} from "../lib/calc";

export default function Dashboard() {
  const db = useDb();
  const { nav, canDo, currentUser, theme } = useApp();
  const { t: tr } = useT();
  const user = currentUser();
  const dark = theme === "dark";
  const chartRef = useRef<HTMLDivElement>(null);
  const t = todayISO();
  const m = monthNow();

  const d = useMemo(() => {
    const today = salesOn(db, t);
    const split = methodSplit(db, m);
    const outstanding = outstandingByCustomer(db);
    const totalOut = outstanding.reduce((s, x) => s + Math.max(0, x.balance), 0);
    const monthPnl = pnl(db, m);
    const low = lowStock(db);
    const invValue = inventoryValue(db);
    const advMonth = db.advances.filter((a) => a.date.startsWith(m)).reduce((s, a) => s + a.amount, 0);
    const salPending = db.workers.filter((w) => w.active).reduce((s, w) => s + Math.max(0, salaryStatus(db, w.id, m).remaining), 0);
    const expMonth = db.expenses.filter((e) => e.date.startsWith(m)).reduce((s, e) => s + e.amount, 0);
    const supPay = db.suppliers.reduce((s, sp) => s + Math.max(0, supplierBalance(db, sp.id)), 0);
    const pendingReq = db.accessRequests.filter((r) => r.status === "pending").length;
    const cash = dayCash(db, t);
    const monthMilkLitres = db.milkEntries.filter((e) => e.date.startsWith(m) && !e.absent).reduce((s, e) => s + e.qty, 0);
    const top = [...outstanding].sort((a, b) => b.balance - a.balance).filter((x) => x.balance > 0).slice(0, 5);
    const sales14 = salesSeries(db, 14);
    const litresSeries = sales14.map((x) => ({
      label: `${+x.date.slice(8, 10)}/${+x.date.slice(5, 7)}`,
      litres: db.milkEntries.filter((e) => e.date === x.date && !e.absent).reduce((s, e) => s + e.qty, 0),
    }));
    const recentPayments = [...db.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    const monthCollected = dSum(split);
    return { today, split, monthCollected, totalOut, monthPnl, low, invValue, advMonth, salPending, expMonth, supPay, pendingReq, cash, monthMilkLitres, top, sales14, litresSeries, recentPayments, outstanding };
  }, [db, t, m]);

  const activeCustomers = db.customers.filter((c) => c.active).length;

  return (
    <div>
      <PageHead
        title={`${tr("Welcome back")}, ${user?.name.split(" ")[0] ?? "Team"}`}
        sub={`${monthLabel(m)} · ${activeCustomers} active customer accounts · Live ledger overview`}
      >
        {canDo("milk.view") && (
          <Btn size="sm" variant="outline" onClick={() => nav("milk")}>
            <Milk size={14} /> {tr("Milk Sheet")}
          </Btn>
        )}
        {canDo("purchases.record") && (
          <Btn size="sm" variant="soft" onClick={() => nav("sales", { tab: "purchases" })}>
            <ShoppingCart size={14} /> {tr("Add Sale")}
          </Btn>
        )}
        {canDo("payments.record") && (
          <Btn size="sm" onClick={() => nav("sales", { tab: "payments" })}>
            <Wallet size={14} /> {tr("Record Payment")}
          </Btn>
        )}
      </PageHead>

      {/* Primary Financial KPIs */}
      <AnimatedContent trigger="mount" distance={22} duration={0.5} stagger={0.07} className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label={tr("Today's Sales")}
          value={inr(d.today.total)}
          icon={TrendingUp}
          tone="pine"
          sub={`Milk ${inr(d.today.milk)} · Products ${inr(d.today.products)}`}
          onClick={() => nav("reports")}
        />
        <StatCard
          label={`${monthLabel(m)} revenue`}
          value={inr(d.monthPnl.revenue)}
          icon={IndianRupee}
          tone="cream"
          sub={`${qty(d.monthMilkLitres)} L milk · Collected ${inr(d.monthCollected)}`}
          onClick={() => nav("reports")}
        />
        <StatCard
          label={tr("Customer Receivables")}
          value={inr(d.totalOut)}
          icon={Users}
          tone={d.totalOut > 0 ? "bad" : "ok"}
          sub={`${d.outstanding.filter((x) => x.balance > 0).length} accounts with open balance`}
          onClick={() => nav("customers")}
        />
        <StatCard
          label={tr("Net Operating Profit")}
          value={inr(d.monthPnl.net)}
          icon={d.monthPnl.net >= 0 ? TrendingUp : TrendingDown}
          tone={d.monthPnl.net >= 0 ? "ok" : "bad"}
          sub={`Gross ${inr(d.monthPnl.gross)} − Opex ${inr(d.monthPnl.opex)}`}
          onClick={() => nav("reports", { tab: "pnl" })}
        />
      </AnimatedContent>

      {/* Operational Health Strip */}
      <AnimatedContent trigger="scroll" distance={18} duration={0.5} stagger={0.05} className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-3.5">
        <button onClick={() => nav("cashbook")} className="card card-hover px-4 py-3 text-left flex items-center gap-3">
          <span className="p-2 rounded-[10px] bg-info-100 text-info-600 dark:bg-info-500/15 dark:text-sky-300 shrink-0">
            {d.cash.closing ? <Lock size={15} /> : <Banknote size={15} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute dark:text-dmute">{tr("Cash Drawer")}</span>
              <Badge tone={d.cash.closing ? "ok" : "warn"}>{d.cash.closing ? tr("Closed") : tr("Open")}</Badge>
            </div>
            <p className="num font-display font-bold text-[16px] mt-0.5">{inr(d.cash.expected)}</p>
            <p className="text-[11px] text-mute dark:text-dmute truncate">UPI today {inr(d.cash.upiIn)}</p>
          </div>
        </button>

        <button onClick={() => nav("products", { tab: "inventory" })} className="card card-hover px-4 py-3 text-left flex items-center gap-3">
          <span className={`p-2 rounded-[10px] shrink-0 ${d.low.length ? "bg-bad-100 text-bad-600 dark:bg-bad-500/15 dark:text-red-300" : "bg-pine-100 text-pine-700 dark:bg-pine-900/45 dark:text-pine-200"}`}>
            <PackageOpen size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute dark:text-dmute">{tr("Inventory")}</span>
              {d.low.length > 0 ? <Badge tone="bad">{d.low.length} low</Badge> : <Badge tone="ok">Healthy</Badge>}
            </div>
            <p className="num font-display font-bold text-[16px] mt-0.5">{inr(d.invValue)}</p>
            <p className="text-[11px] text-mute dark:text-dmute truncate">{db.products.length} SKUs in stock</p>
          </div>
        </button>

        <button onClick={() => nav("staff", { tab: "salaries" })} className="card card-hover px-4 py-3 text-left flex items-center gap-3">
          <span className="p-2 rounded-[10px] bg-warn-100 text-warn-600 dark:bg-warn-500/15 dark:text-amber-300 shrink-0">
            <Briefcase size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute dark:text-dmute">{tr("Payroll & Opex")}</span>
              <ChevronRight size={13} className="text-mute" />
            </div>
            <p className="num font-display font-bold text-[16px] mt-0.5">{inr(d.salPending)} <span className="text-[11px] font-body font-normal text-mute">sal. due</span></p>
            <p className="text-[11px] text-mute dark:text-dmute truncate">Expenses {inr(d.expMonth)} · Suppliers {inr(d.supPay)}</p>
          </div>
        </button>

        <button onClick={() => nav("customers", { tab: "requests" })} className="card card-hover px-4 py-3 text-left flex items-center gap-3">
          <span className={`p-2 rounded-[10px] shrink-0 ${d.pendingReq ? "bg-warn-100 text-warn-600 dark:bg-warn-500/15 dark:text-amber-300" : "bg-ok-100 text-ok-600 dark:bg-ok-500/15 dark:text-emerald-300"}`}>
            <UserPlus size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mute dark:text-dmute">{tr("Portal Requests")}</span>
              <Badge tone={d.pendingReq ? "warn" : "ok"}>{d.pendingReq ? "Action" : "Clear"}</Badge>
            </div>
            <p className="num font-display font-bold text-[16px] mt-0.5">{d.pendingReq} <span className="text-[11px] font-body font-normal text-mute">pending</span></p>
            <p className="text-[11px] text-mute dark:text-dmute truncate">Customer portal access queue</p>
          </div>
        </button>
      </AnimatedContent>

      {/* charts row */}
      <AnimatedContent trigger="scroll" distance={22} duration={0.55} className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card className="lg:col-span-2">
          <CardHead
            title="Sales vs. Collections (14 Days)"
            sub="Daily billed revenue compared against payments received"
            right={
              <div className="flex items-center gap-3 text-[11.5px] font-medium text-mute dark:text-dmute">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-pine-500" />Sales</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-0.5 bg-cream-500 rounded-full" />Payments</span>
                <Badge tone="pine">Live</Badge>
              </div>
            }
          />
          <div ref={chartRef} className="relative px-3 pb-4 overflow-hidden rounded-b-[14px]">
            <Crosshair
              containerRef={chartRef}
              color={dark ? "#34d399" : "#1f7350"}
              opacity={0.32}
              thickness={1}
              lineStyle="dashed"
              targetEffect="lock"
              targetSelector=".recharts-wrapper"
              showCoordinates={false}
              hideCursor={false}
            />
            <SalesChart data={d.sales14} />
          </div>
        </Card>
        <Card>
          <CardHead title="Payment Mix" sub={monthLabel(m)} right={<span className="num text-xs font-semibold text-mute">{inr(d.monthCollected)}</span>} />
          <div className="px-4 pb-4">
            <MethodDonut data={[
              { name: "Cash", value: d.split.cash }, { name: "UPI", value: d.split.upi },
              { name: "Bank", value: d.split.bank }, { name: "Other", value: d.split.other },
            ]} />
            <div className="mt-3 pt-3 border-t border-line dark:border-dline">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Daily Milk Volume (L)</p>
                <span className="num text-[11px] font-semibold text-cream-600 dark:text-cream-400">{qty(d.monthMilkLitres)} L / mo</span>
              </div>
              <LitreArea data={d.litresSeries} />
            </div>
          </div>
        </Card>
      </AnimatedContent>

      {/* bottom row */}
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card>
          <CardHead title="Top Receivables" sub="Customers with highest pending balance" right={<button className="text-xs font-semibold text-pine-600 dark:text-pine-300 hover:underline" onClick={() => nav("customers")}>View all</button>} />
          <div className="px-2 pb-2">
            {d.top.length === 0 ? (
              <div className="py-6 px-3 text-center">
                <CheckCircle2 size={20} className="mx-auto text-ok-500 mb-1" />
                <p className="text-xs text-mute dark:text-dmute">All customer accounts are settled.</p>
              </div>
            ) : (
              <AnimatedList
                items={d.top}
                keyExtractor={({ customer }) => customer.id}
                onItemSelect={({ customer }) => nav("customer", { id: customer.id })}
                renderItem={({ customer: c, balance }) => (
                  <div className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors text-left group">
                    <Avatar name={c.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold truncate group-hover:text-pine-700 dark:group-hover:text-pine-300">{c.name}</span>
                      <span className="block text-[11px] text-mute dark:text-dmute num">{c.code} · {c.mobile}</span>
                    </span>
                    <span className="num font-bold text-[13.5px] text-bad-600 dark:text-red-300">{inr(balance)}</span>
                    <ArrowUpRight size={14} className="text-mute group-hover:text-pine-600 transition-colors" />
                  </div>
                )}
              />
            )}
          </div>
        </Card>

        <Card>
          <CardHead title="Low Stock Alerts" sub="Items at or below minimum threshold" right={d.low.length > 0 ? <Badge tone="bad">{d.low.length} alert{d.low.length > 1 ? "s" : ""}</Badge> : <Badge tone="ok">Optimal</Badge>} />
          <div className="px-2 pb-2">
            {d.low.length === 0 ? (
              <div className="py-6 px-3 text-center">
                <CheckCircle2 size={20} className="mx-auto text-ok-500 mb-1" />
                <p className="text-xs text-mute dark:text-dmute">All products are above minimum stock levels.</p>
              </div>
            ) : (
              <AnimatedList
                items={d.low}
                keyExtractor={(p) => p.id}
                onItemSelect={() => nav("products", { tab: "inventory" })}
                renderItem={(p) => (
                  <div className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors text-left">
                    <span className="p-2 rounded-lg bg-bad-100 text-bad-600 dark:bg-bad-500/15 dark:text-red-300 shrink-0"><AlertTriangle size={15} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold truncate">{p.name}</span>
                      <span className="block text-[11px] text-mute dark:text-dmute">Min {p.minStock} {p.unit}</span>
                    </span>
                    <span className="text-right">
                      <span className="num block font-bold text-[13.5px] text-bad-600 dark:text-red-300">{qty(p.stock)} {p.unit}</span>
                      <span className="block text-[10px] uppercase tracking-wider text-mute">remaining</span>
                    </span>
                  </div>
                )}
              />
            )}
          </div>
        </Card>

        <Card>
          <CardHead title="Recent Collections" sub="Latest customer payments logged" right={<button className="text-xs font-semibold text-pine-600 dark:text-pine-300 hover:underline" onClick={() => nav("sales", { tab: "payments" })}>View all</button>} />
          <div className="px-2 pb-2">
            <AnimatedList
              items={d.recentPayments}
              keyExtractor={(p) => p.id}
              onItemSelect={() => nav("sales", { tab: "payments" })}
              renderItem={(p) => {
                const c = db.customers.find((x) => x.id === p.customerId);
                return (
                  <div className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-pine-50/50 dark:hover:bg-dcard2/50 transition-colors">
                    <span className="p-1.5 rounded-lg bg-ok-100 text-ok-600 dark:bg-ok-500/15 dark:text-emerald-300 shrink-0">
                      {p.method === "upi" ? <Smartphone size={13} /> : p.method === "bank" ? <Landmark size={13} /> : <Banknote size={13} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold truncate">{c?.name}</span>
                      <span className="block text-[11px] text-mute dark:text-dmute">{fmtDate(p.date)} · {p.method.toUpperCase()}{p.ref ? ` · ${p.ref}` : ""}</span>
                    </span>
                    <span className="num font-bold text-[13.5px] text-ok-600 dark:text-emerald-300">+{inr(p.amount)}</span>
                  </div>
                );
              }}
            />
          </div>
        </Card>
      </div>

      {/* Store Operations MagicBento */}
      <div className="mt-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display font-bold text-[16px] tracking-tight">Store Operations Hub</h2>
            <p className="text-xs text-mute dark:text-dmute">Interactive shortcuts across analytics, billing, WhatsApp, and ledger security</p>
          </div>
        </div>
        <MagicBento
          theme={dark ? "dark" : "light"}
          glowColor={dark ? "#34d399" : "#12603f"}
          columns={4}
          rowHeight={188}
          gap={12}
          radius={16}
          enableBorderGlow
          enableSpotlight
          spotlightRadius={280}
          enableStars={dark}
          particleCount={16}
          enableTilt
          clickEffect
          items={[
            { label: "P&L Live", title: "Revenue Curve", description: "Scrub daily sales performance & margins", visual: "analytics", onClick: () => nav("reports", { tab: "pnl" }) },
            { label: "Cash & UPI", title: "Weekly Collections", description: "Track cash, UPI & bank settlements", visual: "dashboard", onClick: () => nav("sales", { tab: "payments" }) },
            { label: "Shared Khata", title: "Live Store Ledger", description: "Daily milk sheets, credit purchases, and customer balances synced across staff roles", visual: "collaboration", colSpan: 2, rowSpan: 2, onClick: () => nav("milk") },
            { label: "Month-End", title: "Automated Billing", description: "One-click monthly bill snapshots with historical milk rate protection", visual: "automation", colSpan: 2, rowSpan: 2, onClick: () => nav("billing") },
            { label: "Outreach & Export", title: "WhatsApp & Excel", description: "Send bills & export .xlsx reports", visual: "integration", onClick: () => nav("whatsapp") },
            { label: "Audit & Access", title: "Role Protection", description: "Owner, staff & read-only portal guard", visual: "security", onClick: () => nav("audit") },
          ]}
        />
      </div>

      {/* quick secondary links & audit strip */}
      <ElectricBorder color={dark ? "#34d399" : "#1f7350"} glowColor="#e0a93e" intensity={0.45} chaos={0.3} speed={0.75} borderRadius={14} className="mt-4">
      <Card>
        <CardHead
          title="Recent Audit Activity"
          sub="Immutable log of ledger edits, payments, stock adjustments, and system events"
          right={
            <div className="flex items-center gap-3">
              <button className="text-xs font-semibold text-mute hover:text-ink dark:hover:text-dink" onClick={() => nav("expenses")}><Flame size={12} className="inline mr-1" />Expenses ({inr(d.expMonth)})</button>
              <button className="text-xs font-semibold text-mute hover:text-ink dark:hover:text-dink" onClick={() => nav("suppliers")}><Truck size={12} className="inline mr-1" />Suppliers ({inr(d.supPay)})</button>
              <button className="text-xs font-semibold text-pine-600 dark:text-pine-300 hover:underline" onClick={() => nav("audit")}>Full audit log</button>
            </div>
          }
        />
        <div className="px-4 pb-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {db.audit.slice(0, 6).map((a) => (
            <div key={a.id} className="rounded-[10px] border border-line dark:border-dline px-3 py-2.5 flex gap-2.5 items-start bg-paper/40 dark:bg-dcard2/40">
              <Badge tone={a.action === "CREATE" ? "ok" : a.action === "DELETE" || a.action === "REJECT" ? "bad" : a.action === "IMPORT" || a.action === "RESTORE" ? "info" : "warn"}>{a.action}</Badge>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium leading-snug truncate">{a.detail}</p>
                <p className="text-[11px] text-mute dark:text-dmute mt-0.5 num">{a.user} · {fmtDate(a.at)} {a.at.length > 10 ? a.at.slice(11, 16) : ""}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
      </ElectricBorder>

      {/* Bottom About, Store Highlights & Terms Strip */}
      <Card className="mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <p className="font-display font-bold text-[15px]">{db.settings.shopName} — Store Info &amp; Legal</p>
            <p className="text-xs text-mute dark:text-dmute">About our store, Google Business contact details, and billing terms</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn size="sm" variant="outline" onClick={() => nav("about")}><Info size={13} /> About &amp; Contact</Btn>
            <Btn size="sm" variant="outline" onClick={() => nav("terms")}><FileText size={13} /> Terms &amp; Conditions</Btn>
            <a
              href={BILAL_DAIRY_MAPS_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-pine-700 hover:bg-pine-600 text-white text-xs font-semibold transition-colors"
            >
              <MapPin size={13} /> BILAL DAIRY on Google <ExternalLink size={11} />
            </a>
          </div>
        </div>
        <StoreHighlightsLoop theme={theme} />
      </Card>
    </div>
  );
}

function dSum(s: { cash: number; upi: number; bank: number; other: number }) {
  return s.cash + s.upi + s.bank + s.other;
}
