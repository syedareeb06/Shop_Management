import { useMemo, useState } from "react";
import { FileText, Wand2, MessageCircle, Download, CheckCheck } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, Badge, StatusBadge, MonthNav, TableWrap, Avatar } from "../components/ui";
import { BillModal } from "../components/docmodals";
import { inr, fmtDateFull, waLink, billMessage } from "../lib/format";
import { monthNow, addMonths, monthLabel, billLive, customerBalance, todayISO } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import { openSafeExternal } from "../lib/sanitize";
import { useT } from "../lib/i18n";
import type { Bill } from "../lib/types";

export default function Billing() {
  const db = useDb();
  const { generateBills, canDo } = useApp();
  const { t } = useT();
  const [month, setMonth] = useState(addMonths(monthNow(), -1));
  const [filter, setFilter] = useState<"all" | "pending" | "partial" | "paid" | "missing">("all");
  const [view, setView] = useState<Bill | null>(null);

  const rows = useMemo(() => {
    return db.customers.map((c) => {
      const bill = db.bills.find((b) => b.customerId === c.id && b.month === month);
      const live = bill ? billLive(db, bill) : null;
      return { c, bill, live };
    })
      .filter((r) => r.c.active || r.bill)
      .filter((r) => {
        if (filter === "missing") return !r.bill;
        if (filter === "all") return true;
        const st = r.live?.status ?? "pending";
        return r.bill && st === filter;
      })
      .sort((a, b) => (b.live?.remaining ?? customerBalance(db, b.c.id)) - (a.live?.remaining ?? customerBalance(db, a.c.id)));
  }, [db, month, filter]);

  const totals = useMemo(() => {
    let total = 0, paid = 0, remaining = 0, count = 0;
    for (const { bill, live } of rows) {
      if (!bill || !live) continue;
      total += bill.total; paid += live.paid; remaining += Math.max(0, live.remaining); count++;
    }
    return { total, paid, remaining, count, missing: rows.filter((r) => !r.bill).length };
  }, [rows]);

  const custName = (id: string) => db.customers.find((c) => c.id === id)?.name ?? "?";

  return (
    <div>
      <PageHead title={t("Monthly Bills")} sub="Bills are permanent snapshots — previous balance, milk, products, charges and payments frozen at generation">
        <Btn variant="outline" onClick={() => exportXLSX(`bills-${month}`, [{ name: monthLabel(month), rows: rows.filter((r) => r.bill).map(({ c, bill, live }) => ({ Customer: c.name, Code: c.code, "Milk (L)": bill!.milkLitres, "Milk (₹)": bill!.milkAmount, "Products (₹)": bill!.purchasesAmount, "Others (₹)": bill!.othersAmount, "Prev balance": bill!.previousBalance, Total: bill!.total, Paid: live!.paid, Pending: Math.max(0, live!.remaining), Status: live!.status })) }])}><Download size={14} /> {t("Excel")}</Btn>
        {canDo("bills.manage") && <Btn onClick={() => generateBills(month)}><Wand2 size={14} /> Generate all bills</Btn>}
      </PageHead>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4 stagger">
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Bills generated</p><p className="num font-display font-bold text-2xl mt-1">{totals.count}<span className="text-sm text-mute font-body font-normal"> / {rows.length}</span></p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Billed total</p><p className="num font-display font-bold text-2xl mt-1">{inr(totals.total)}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Collected</p><p className="num font-display font-bold text-2xl mt-1 text-ok-600">{inr(totals.paid)}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Still pending</p><p className="num font-display font-bold text-2xl mt-1 text-bad-600 dark:text-red-300">{inr(totals.remaining)}</p></Card>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <MonthNav month={month} onChange={setMonth} />
        {(["all", "pending", "partial", "paid", "missing"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all capitalize ${filter === f ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline text-inksoft dark:text-dmute hover:border-pine-400"}`}>
            {f === "missing" ? "Not generated" : f}
          </button>
        ))}
      </div>

      <TableWrap>
        <table className="tbl">
          <thead><tr><th>Customer</th><th className="text-right">Prev bal.</th><th className="text-right">Milk</th><th className="text-right">Products</th><th className="text-right">Total</th><th className="text-right">Paid</th><th className="text-right">Pending</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
          <tbody>
            {rows.map(({ c, bill, live }) => (
              <tr key={c.id}>
                <td>
                  <div className="flex items-center gap-2.5"><Avatar name={c.name} size={30} /><div><p className="font-semibold text-[13.5px]">{c.name}</p><p className="text-[11px] text-mute dark:text-dmute num">{c.code}</p></div></div>
                </td>
                {bill ? (
                  <>
                    <td className="num text-right">{inr(bill.previousBalance)}</td>
                    <td className="num text-right">{bill.milkLitres} L · {inr(bill.milkAmount)}</td>
                    <td className="num text-right">{inr(bill.purchasesAmount + bill.othersAmount)}</td>
                    <td className="num text-right font-bold">{inr(bill.total)}</td>
                    <td className="num text-right text-ok-600 font-semibold">{inr(live!.paid)}</td>
                    <td className={`num text-right font-bold ${live!.remaining > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(Math.max(0, live!.remaining))}</td>
                    <td><StatusBadge status={live!.status} /></td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button type="button" aria-label={`View or print bill for ${c.name}`} title="View / print bill" className="p-2 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40 cursor-pointer" onClick={() => setView(bill)}><FileText size={15} /></button>
                        <button type="button" aria-label={`Send bill via WhatsApp to ${c.name}`} title="Send on WhatsApp" className="p-2 rounded-lg text-ok-600 hover:bg-ok-100 dark:hover:bg-ok-500/15 cursor-pointer" onClick={() => openSafeExternal(waLink(c.mobile, billMessage(db.settings, c, bill)))}><MessageCircle size={15} /></button>
                        {canDo("bills.manage") && <button type="button" aria-label={`Regenerate bill for ${c.name}`} title="Regenerate with latest entries" className="p-2 rounded-lg text-cream-600 hover:bg-cream-100 dark:hover:bg-cream-500/15 cursor-pointer" onClick={() => generateBills(month, c.id)}><Wand2 size={15} /></button>}
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td colSpan={6} className="text-[12.5px] text-mute dark:text-dmute italic">Bill not generated for {monthLabel(month)} — current pending {inr(customerBalance(db, c.id))}</td>
                    <td><Badge tone="neutral">—</Badge></td>
                    <td className="text-right">{canDo("bills.manage") && <Btn size="xs" onClick={() => generateBills(month, c.id)}>Generate</Btn>}</td>
                  </>
                )}
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9}><div className="py-12 text-center text-sm text-mute">No bills match this filter.</div></td></tr>}
          </tbody>
        </table>
      </TableWrap>

      {view && (() => {
        const c = db.customers.find((x) => x.id === view.customerId);
        return c ? <BillModal bill={view} customer={c} settings={db.settings} onClose={() => setView(null)} /> : null;
      })()}
    </div>
  );
}
