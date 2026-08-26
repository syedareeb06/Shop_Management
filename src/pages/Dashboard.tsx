import { useMemo } from "react";
import {
  Users, UserPlus, Milk, PackageOpen, Wallet, TrendingUp, TrendingDown, IndianRupee, Banknote,
  Smartphone, Landmark, AlertTriangle, Briefcase, Truck, Flame, ShoppingCart, Receipt, ArrowUpRight, ArrowRight,
} from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { StatCard, Card, CardHead, Badge, Avatar, StatusBadge } from "../components/ui";
import { SalesChart, MethodDonut, LitreArea } from "../components/charts";
import { inr, qty, fmtDate } from "../lib/format";
import {
  todayISO, monthNow, addMonths, salesOn, salesSeries, methodSplit, outstandingByCustomer,
  inventoryValue, lowStock, supplierBalance, salaryStatus, pnl, monthLabel, dayCash,
} from "../lib/calc";

export default function Dashboard() {
  const db = useDb();
  const nav = useApp((s) => s.nav);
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
    const top = [...outstanding].sort((a, b) => b.balance - a.balance).filter((x) => x.balance > 0).slice(0, 5);
    const sales14 = salesSeries(db, 14);
    const litresSeries = (() => {
      const days = sales14.map((x) => x.date);
      return days.map((dt) => ({
        label: `${+dt.slice(8, 10)}/${+dt.slice(5, 7)}`,
        litres: db.milkEntries.filter((e) => e.date === dt && !e.absent).reduce((s, e) => s + e.qty, 0),
      }));
    })();
    const recentPayments = [...db.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    return { today, split, totalOut, monthPnl, low, invValue, advMonth, salPending, expMonth, supPay, pendingReq, cash, top, sales14, litresSeries, recentPayments, outstanding };
  }, [db]);

  const activeCustomers = db.customers.filter((c) => c.active).length;

  return (
    <div>
      <PageHead title={`Namaste, ${useApp.getState().currentUser()?.name.split(" ")[0]} 🙏`} sub={`${monthLabel(m)} · here's how the shop is doing today`}>
        <button onClick={() => nav("sales", { tab: "payments" })} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-pine-700 dark:text-pine-300 hover:underline">
          Record a payment <ArrowRight size={14} />
        </button>
      </PageHead>

      {/* KPI grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 stagger">
        <StatCard label="Today's sales" value={inr(d.today.total)} icon={TrendingUp} tone="pine" sub={`Milk ${inr(d.today.milk)} · Products ${inr(d.today.products)}`} onClick={() => nav("reports")} />
        <StatCard label="Month sales" value={inr(d.monthPnl.revenue)} icon={IndianRupee} tone="cream" sub={monthLabel(m)} onClick={() => nav("reports")} />
        <StatCard label="Customer outstanding" value={inr(d.totalOut)} icon={Users} tone="bad" sub={`${d.outstanding.filter((x) => x.balance > 0).length} customers owe money`} onClick={() => nav("customers")} />
        <StatCard label="Payments (month)" value={inr(d.split.cash + d.split.upi + d.split.bank + d.split.other)} icon={Wallet} tone="ok" sub={`Cash ${inr(d.split.cash)} · UPI ${inr(d.split.upi)}`} onClick={() => nav("sales", { tab: "payments" })} />
        <StatCard label="Today's cash in hand" value={inr(d.cash.expected)} icon={Banknote} tone="info" sub={`${d.cash.closing ? "Day closed" : "Closing pending"} · UPI today ${inr(d.cash.upiIn)}`} onClick={() => nav("cashbook")} />
        <StatCard label="Milk sold (month)" value={`${qty(db.milkEntries.filter((e) => e.date.startsWith(m) && !e.absent).reduce((s, e) => s + e.qty, 0))} L`} icon={Milk} tone="cream" sub={inr(d.monthPnl.milkRevenue)} onClick={() => nav("milk")} />
        <StatCard label="Inventory value" value={inr(d.invValue)} icon={PackageOpen} tone="pine" sub={`${d.low.length} low-stock item${d.low.length === 1 ? "" : "s"}`} onClick={() => nav("products", { tab: "inventory" })} />
        <StatCard label="Access requests" value={d.pendingReq} icon={UserPlus} tone={d.pendingReq ? "warn" : "neutral"} sub={d.pendingReq ? "Waiting for approval" : "All handled"} onClick={() => nav("customers", { tab: "requests" })} />
        <StatCard label="Salaries pending" value={inr(d.salPending)} icon={Briefcase} tone="warn" sub={`Advances given: ${inr(d.advMonth)}`} onClick={() => nav("staff", { tab: "salaries" })} />
        <StatCard label="Shop expenses (month)" value={inr(d.expMonth)} icon={Flame} tone="bad" sub="Rent, electricity, transport…" onClick={() => nav("expenses")} />
        <StatCard label="Supplier payables" value={inr(d.supPay)} icon={Truck} tone="info" sub={`${db.suppliers.filter((s) => supplierBalance(db, s.id) > 0).length} suppliers due`} onClick={() => nav("suppliers")} />
        <StatCard label="Net operating result" value={inr(d.monthPnl.net)} icon={d.monthPnl.net >= 0 ? TrendingUp : TrendingDown} tone={d.monthPnl.net >= 0 ? "ok" : "bad"} sub={`Gross ${inr(d.monthPnl.gross)} − Opex ${inr(d.monthPnl.opex)}`} onClick={() => nav("reports", { tab: "pnl" })} />
      </div>

      {/* charts row */}
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card className="lg:col-span-2">
          <CardHead title="Last 14 days — sales vs payments" sub="What the shop earned against what customers paid" right={<Badge tone="pine">Live</Badge>} />
          <div className="px-3 pb-4"><SalesChart data={d.sales14} /></div>
        </Card>
        <Card>
          <CardHead title="Payment methods" sub={monthLabel(m)} />
          <div className="px-4 pb-4">
            <MethodDonut data={[
              { name: "Cash", value: d.split.cash }, { name: "UPI", value: d.split.upi },
              { name: "Bank", value: d.split.bank }, { name: "Other", value: d.split.other },
            ]} />
            <div className="mt-3 pt-3 border-t border-line dark:border-dline">
              <p className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute mb-2">Daily milk litres</p>
              <LitreArea data={d.litresSeries} />
            </div>
          </div>
        </Card>
      </div>

      {/* bottom row */}
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card>
          <CardHead title="Top pending customers" sub="Who owes the most right now" right={<button className="text-xs font-semibold text-pine-600 dark:text-pine-300 hover:underline" onClick={() => nav("customers")}>View all</button>} />
          <div className="px-2 pb-2">
            {d.top.length === 0 && <p className="text-xs text-mute dark:text-dmute px-3 pb-3">No pending balances — everything is settled! 🎉</p>}
            {d.top.map(({ customer: c, balance }) => (
              <button key={c.id} onClick={() => nav("customer", { id: c.id })} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors text-left">
                <Avatar name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold truncate">{c.name}</span>
                  <span className="block text-[11px] text-mute dark:text-dmute">{c.code} · {c.mobile}</span>
                </span>
                <span className="num font-bold text-[14px] text-bad-600 dark:text-red-300">{inr(balance)}</span>
                <ArrowUpRight size={14} className="text-mute" />
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHead title="Low stock alerts" sub="Restock before these run out" right={d.low.length > 0 && <Badge tone="bad">{d.low.length}</Badge>} />
          <div className="px-2 pb-2">
            {d.low.length === 0 && <p className="text-xs text-mute dark:text-dmute px-3 pb-3">All products above minimum stock.</p>}
            {d.low.map((p) => (
              <button key={p.id} onClick={() => nav("products", { tab: "inventory" })} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors text-left">
                <span className="p-2 rounded-lg bg-bad-100 text-bad-600 dark:bg-bad-500/15 dark:text-red-300 shrink-0"><AlertTriangle size={15} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold truncate">{p.name}</span>
                  <span className="block text-[11px] text-mute dark:text-dmute">min {p.minStock} {p.unit}</span>
                </span>
                <span className="text-right">
                  <span className="num block font-bold text-[14px] text-bad-600 dark:text-red-300">{qty(p.stock)} {p.unit}</span>
                  <span className="block text-[10px] uppercase tracking-wider text-mute">left</span>
                </span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHead title="Recent payments" sub="Latest money received" right={<button className="text-xs font-semibold text-pine-600 dark:text-pine-300 hover:underline" onClick={() => nav("sales", { tab: "payments" })}>All</button>} />
          <div className="px-2 pb-2">
            {d.recentPayments.map((p) => {
              const c = db.customers.find((x) => x.id === p.customerId);
              return (
                <div key={p.id} className="flex items-center gap-3 px-3 py-2">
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
            })}
          </div>
        </Card>
      </div>

      {/* audit strip */}
      <Card className="mt-4">
        <CardHead title="Latest activity" sub="Everything important that happened in the shop" right={<button className="text-xs font-semibold text-pine-600 dark:text-pine-300 hover:underline" onClick={() => nav("audit")}>Audit log</button>} />
        <div className="px-4 pb-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {db.audit.slice(0, 6).map((a) => (
            <div key={a.id} className="rounded-[10px] border border-line dark:border-dline px-3 py-2.5 flex gap-2.5 items-start">
              <Badge tone={a.action === "CREATE" ? "ok" : a.action === "DELETE" || a.action === "REJECT" ? "bad" : a.action === "IMPORT" || a.action === "RESTORE" ? "info" : "warn"}>{a.action}</Badge>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium leading-snug truncate">{a.detail}</p>
                <p className="text-[11px] text-mute dark:text-dmute mt-0.5">{a.user} · {fmtDate(a.at)} {a.at.length > 10 ? a.at.slice(11, 16) : ""}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
