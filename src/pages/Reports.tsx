import { useMemo, useState } from "react";
import { Download, TrendingUp, IndianRupee, FileBarChart2 } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, Tabs, MonthNav, TableWrap, Avatar } from "../components/ui";
import { SalesChart, PLBars } from "../components/charts";
import { inr, qty, fmtDateFull } from "../lib/format";
import { monthNow, monthLabel, addMonths, pnl, salesSeries, outstandingByCustomer, topProducts, milkForMonth, salaryStatus, supplierBalance, daysInMonth, pad } from "../lib/calc";
import { exportXLSX } from "../lib/excel";

export default function Reports() {
  const db = useDb();
  const { params } = useApp();
  const [tab, setTab] = useState(params.tab ?? "sales");
  const [month, setMonth] = useState(monthNow());
  const dark = useApp((s) => s.theme === "dark");

  const p = useMemo(() => pnl(db, month), [db, month]);
  const series = useMemo(() => salesSeries(db, 30), [db]);

  const custReport = useMemo(() => outstandingByCustomer(db).map((x) => {
    const milk = db.milkEntries.filter((e) => e.customerId === x.customer.id && e.date.startsWith(month) && !e.absent).reduce((s, e) => s + e.amount, 0);
    const prods = db.purchases.filter((e) => e.customerId === x.customer.id && e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0);
    const pays = db.payments.filter((e) => e.customerId === x.customer.id && e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0);
    return { ...x, milk, prods, pays };
  }).sort((a, b) => b.balance - a.balance), [db, month]);

  const productReport = useMemo(() => {
    const map = new Map<string, { name: string; unit: string; qty: number; revenue: number; cost: number }>();
    for (const pu of db.purchases) {
      if (!pu.date.startsWith(month)) continue;
      const prod = db.products.find((x) => x.id === pu.productId);
      const cur = map.get(pu.productId) ?? { name: pu.productName, unit: pu.unit, qty: 0, revenue: 0, cost: 0 };
      cur.qty += pu.qty; cur.revenue += pu.amount; cur.cost += (prod ? pu.qty * prod.costPrice : pu.amount * 0.85);
      map.set(pu.productId, cur);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [db, month]);

  const expRows = (name: string, rows: Record<string, unknown>[]) => exportXLSX(`${name}-${month}`, [{ name: monthLabel(month), rows }]);

  return (
    <div>
      <PageHead title="Reports & Profit/Loss" sub="Every figure is computed live from the ledger — nothing is hand-entered" />
      <Tabs active={tab} onChange={setTab} tabs={[
        { id: "sales", label: "Sales" }, { id: "customers", label: "Customers" }, { id: "milk", label: "Milk" },
        { id: "products", label: "Products" }, { id: "staff", label: "Staff" }, { id: "suppliers", label: "Suppliers" },
        { id: "expenses", label: "Expenses" }, { id: "pnl", label: "Profit / Loss", icon: TrendingUp },
      ]} />

      <div className="flex items-center justify-between flex-wrap gap-2 mt-4 mb-4">
        <MonthNav month={month} onChange={setMonth} />
        <Btn size="sm" variant="outline" onClick={() => {
          if (tab === "customers") expRows("customer-report", custReport.map((r) => ({ Customer: r.customer.name, "Milk (₹)": r.milk, "Products (₹)": r.prods, "Paid (₹)": r.pays, "Pending now (₹)": r.balance })));
          else if (tab === "products") expRows("product-report", productReport.map((r) => ({ Product: r.name, "Qty sold": r.qty, "Revenue (₹)": r.revenue, "Cost (₹)": Math.round(r.cost), "Margin (₹)": Math.round(r.revenue - r.cost) })));
          else if (tab === "pnl") expRows("profit-loss", [{ Item: "Milk revenue", Amount: p.milkRevenue }, { Item: "Product revenue", Amount: p.productRevenue }, { Item: "Other charges", Amount: p.otherRevenue }, { Item: "TOTAL REVENUE", Amount: p.revenue }, { Item: "Milk procurement cost", Amount: -p.milkCost }, { Item: "Product cost", Amount: -p.productCost }, { Item: "GROSS PROFIT", Amount: p.gross }, { Item: "Salaries", Amount: -p.salaries }, { Item: "Shop expenses", Amount: -p.expenses }, { Item: "NET OPERATING RESULT", Amount: p.net }]);
          else expRows("sales-report", series.map((s) => ({ Date: s.date, "Sales (₹)": s.sales, "Payments (₹)": s.payments })));
        }}><Download size={13} /> Export current report</Btn>
      </div>

      {tab === "sales" && (
        <div className="space-y-4">
          <Card><CardHead title="Last 30 days" sub="Daily sales vs payments received" /><div className="px-3 pb-4"><SalesChart data={series} /></div></Card>
          <div className="grid sm:grid-cols-3 gap-3">
            <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Milk sales</p><p className="num font-display font-bold text-xl mt-1">{inr(p.milkRevenue)}</p></Card>
            <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Product sales</p><p className="num font-display font-bold text-xl mt-1">{inr(p.productRevenue)}</p></Card>
            <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Other charges</p><p className="num font-display font-bold text-xl mt-1">{inr(p.otherRevenue)}</p></Card>
          </div>
        </div>
      )}

      {tab === "customers" && (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Customer</th><th className="text-right">Milk ({monthLabel(month).split(" ")[0]})</th><th className="text-right">Products</th><th className="text-right">Paid</th><th className="text-right">Pending now</th></tr></thead>
            <tbody>
              {custReport.map((r) => (
                <tr key={r.customer.id}>
                  <td><div className="flex items-center gap-2.5"><Avatar name={r.customer.name} size={28} /><span className="font-semibold">{r.customer.name}</span></div></td>
                  <td className="num text-right">{inr(r.milk)}</td>
                  <td className="num text-right">{inr(r.prods)}</td>
                  <td className="num text-right text-ok-600">{inr(r.pays)}</td>
                  <td className={`num text-right font-bold ${r.balance > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      {tab === "milk" && (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Customer</th><th className="text-right">Litres</th><th className="text-right">Absent days</th><th className="text-right">Avg rate</th><th className="text-right">Revenue</th></tr></thead>
            <tbody>
              {db.customers.map((c) => {
                const m = milkForMonth(db.milkEntries, db.milkRates, c.id, month);
                if (!m.litres && !m.absents) return null;
                return (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.name}</td>
                    <td className="num text-right font-bold">{qty(m.litres)} L</td>
                    <td className="num text-right">{m.absents ? <Badge tone="bad">{m.absents}</Badge> : "—"}</td>
                    <td className="num text-right">₹{m.litres ? Math.round(m.amount / m.litres) : 0}/L</td>
                    <td className="num text-right font-bold text-pine-700 dark:text-pine-300">{inr(m.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      )}

      {tab === "products" && (
        <div className="grid lg:grid-cols-2 gap-4">
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Product</th><th className="text-right">Sold</th><th className="text-right">Revenue</th><th className="text-right">Margin</th></tr></thead>
              <tbody>
                {productReport.map((r, i) => (
                  <tr key={i}>
                    <td className="font-semibold">{i + 1}. {r.name}</td>
                    <td className="num text-right">{qty(r.qty)} {r.unit}</td>
                    <td className="num text-right font-bold">{inr(r.revenue)}</td>
                    <td className="num text-right text-ok-600 font-semibold">{inr(Math.round(r.revenue - r.cost))}</td>
                  </tr>
                ))}
                {productReport.length === 0 && <tr><td colSpan={4}><div className="py-10 text-center text-sm text-mute">No product sales this month.</div></td></tr>}
              </tbody>
            </table>
          </TableWrap>
          <Card className="h-fit">
            <CardHead title="Best sellers" sub={`Top revenue generators — ${monthLabel(month)}`} />
            <div className="px-4 pb-4 space-y-2.5">
              {topProducts(db, month).map((t, i) => {
                const max = topProducts(db, month)[0]?.revenue ?? 1;
                return (
                  <div key={i} className="flex items-center gap-3">
                    <span className="num font-display font-bold text-mute w-5">{i + 1}</span>
                    <div className="flex-1 h-6 rounded-md bg-pine-50 dark:bg-dcard2 overflow-hidden relative">
                      <div className="h-full rounded-md bg-gradient-to-r from-cream-500 to-cream-400" style={{ width: `${(t.revenue / max) * 100}%` }} />
                      <span className="absolute inset-0 flex items-center px-2 text-[10.5px] font-bold">{t.name}</span>
                    </div>
                    <span className="num font-bold text-[12.5px] w-[72px] text-right">{inr(t.revenue)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {tab === "staff" && (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Worker</th><th className="text-right">Salary</th><th className="text-right">Advances</th><th className="text-right">Payable</th><th className="text-right">Paid</th><th className="text-right">Pending</th></tr></thead>
            <tbody>
              {db.workers.map((w) => {
                const st = salaryStatus(db, w.id, month);
                return (
                  <tr key={w.id}>
                    <td className="font-semibold">{w.name} <span className="text-mute text-[11px]">· {w.role}</span></td>
                    <td className="num text-right">{inr(st.salary)}</td>
                    <td className="num text-right text-warn-600">{inr(st.advances)}</td>
                    <td className="num text-right font-bold">{inr(st.payable)}</td>
                    <td className="num text-right text-ok-600">{inr(st.paid)}</td>
                    <td className={`num text-right font-bold ${st.remaining > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(Math.max(0, st.remaining))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      )}

      {tab === "suppliers" && (
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Supplier</th><th className="text-right">Purchased (all time)</th><th className="text-right">Paid</th><th className="text-right">Outstanding</th></tr></thead>
            <tbody>
              {db.suppliers.map((s) => {
                const bought = db.supplierPurchases.filter((x) => x.supplierId === s.id).reduce((a, x) => a + x.amount, 0) + s.openingBalance;
                const paid = db.supplierPayments.filter((x) => x.supplierId === s.id).reduce((a, x) => a + x.amount, 0);
                return (
                  <tr key={s.id}>
                    <td className="font-semibold">{s.name}</td>
                    <td className="num text-right">{inr(bought)}</td>
                    <td className="num text-right text-ok-600">{inr(paid)}</td>
                    <td className={`num text-right font-bold ${bought - paid > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(bought - paid)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      )}

      {tab === "expenses" && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {p.expenseCats.map(([cat, amt]) => (
            <Card key={cat} className="p-4 card-hover">
              <div className="flex items-center justify-between">
                <p className="font-display font-semibold text-[14px]">{cat}</p>
                <Badge tone="cream">{Math.round((amt / Math.max(1, p.expenses)) * 100)}%</Badge>
              </div>
              <p className="num font-display font-bold text-xl mt-1.5">{inr(amt)}</p>
              <div className="h-1.5 rounded-full bg-line dark:bg-dline mt-2 overflow-hidden"><div className="h-full bg-warn-500 rounded-full" style={{ width: `${(amt / Math.max(1, p.expenses)) * 100}%` }} /></div>
            </Card>
          ))}
          {p.expenseCats.length === 0 && <Card className="p-6 text-sm text-mute sm:col-span-2 lg:col-span-3 text-center">No expenses recorded in {monthLabel(month)}.</Card>}
        </div>
      )}

      {tab === "pnl" && (
        <div className="grid lg:grid-cols-5 gap-4">
          <Card className="lg:col-span-2">
            <CardHead title={`${monthLabel(month)} — P/L statement`} sub="Revenue − cost of goods = gross profit · gross − operating = net" />
            <div className="px-4 pb-4 space-y-1.5 text-[13.5px]">
              {[
                ["Milk revenue", p.milkRevenue, ""],
                ["Product sales", p.productRevenue, ""],
                ["Other charges", p.otherRevenue, ""],
              ].map(([l, v]) => (
                <div key={l as string} className="flex justify-between"><span className="text-inksoft dark:text-dmute">{l}</span><span className="num font-semibold">{inr(v as number)}</span></div>
              ))}
              <div className="flex justify-between font-bold border-t border-line dark:border-dline pt-2 mt-2"><span>Total revenue</span><span className="num">{inr(p.revenue)}</span></div>
              <div className="flex justify-between text-mute"><span>− Milk procurement ({db.settings.milkCostPerL}/L)</span><span className="num">{inr(-p.milkCost)}</span></div>
              <div className="flex justify-between text-mute"><span>− Product cost</span><span className="num">{inr(-p.productCost)}</span></div>
              <div className="flex justify-between font-bold border-t border-line dark:border-dline pt-2 mt-1"><span>Gross profit</span><span className="num text-pine-700 dark:text-pine-300">{inr(p.gross)}</span></div>
              <div className="flex justify-between text-mute"><span>− Salaries</span><span className="num">{inr(-p.salaries)}</span></div>
              <div className="flex justify-between text-mute"><span>− Shop expenses</span><span className="num">{inr(-p.expenses)}</span></div>
              <div className={`flex justify-between font-bold text-[16px] rounded-[10px] px-3 py-2.5 mt-2 ${p.net >= 0 ? "bg-ok-100 dark:bg-ok-500/15 text-ok-600" : "bg-bad-100 dark:bg-bad-500/15 text-bad-600 dark:text-red-300"}`}>
                <span>Net operating result</span><span className="num">{inr(p.net)}</span>
              </div>
              <p className="text-[11px] text-mute leading-relaxed pt-1">Milk cost uses the procurement rate set in Settings (₹{db.settings.milkCostPerL}/L). Product cost uses stored cost prices. Unpaid salaries are accrued for the month they belong to.</p>
            </div>
          </Card>
          <Card className="lg:col-span-3">
            <CardHead title="At a glance" />
            <div className="px-3 pb-4">
              <PLBars data={[
                { label: "Revenue", value: p.revenue, fill: "#1f7350" },
                { label: "Cost of goods", value: p.cogs, fill: "#e0a93e" },
                { label: "Gross profit", value: Math.max(0, p.gross), fill: dark ? "#4f9472" : "#8bb99d" },
                { label: "Salaries", value: p.salaries, fill: "#2c6d8f" },
                { label: "Expenses", value: p.expenses, fill: "#c04437" },
                { label: "Net", value: Math.max(0, p.net), fill: p.net >= 0 ? "#1f8a4c" : "#c04437" },
              ]} />
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
