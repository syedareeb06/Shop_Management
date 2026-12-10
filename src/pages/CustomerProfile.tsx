import { useMemo, useState } from "react";
import { ArrowLeft, MessageCircle, Wallet, ShoppingCart, Printer, Plus, FileText, CalendarRange, Smartphone, Banknote, Landmark, Phone, CreditCard } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, StatusBadge, Tabs, MonthNav, Avatar, TableWrap, EmptyState, Money, Modal } from "../components/ui";
import { BillModal, ReceiptModal, StatementModal } from "../components/docmodals";
import ReflectiveCard from "../components/reactbits/ReflectiveCard";
import { inr, qty, fmtDateFull, waLink, reminderMessage, METHOD_LABEL } from "../lib/format";
import { customerBalance, monthSummary, milkForMonth, monthNow, addMonths, endOfMonth, shiftDate, todayISO, billLive, monthLabel, customerLedger } from "../lib/calc";
import type { Bill, Payment } from "../lib/types";

export default function CustomerProfile() {
  const db = useDb();
  const { params, nav, canDo, generateBills, toast, theme } = useApp();
  const c = db.customers.find((x) => x.id === params.id);
  const [tab, setTab] = useState("overview");
  const [month, setMonth] = useState(monthNow());
  const [viewBill, setViewBill] = useState<Bill | null>(null);
  const [receipt, setReceipt] = useState<{ p: Payment; prev: number; rem: number } | null>(null);
  const [stmtOpen, setStmtOpen] = useState(false);
  const [stmtView, setStmtView] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [stmtFrom, setStmtFrom] = useState(`${monthNow()}-01`);
  const [stmtTo, setStmtTo] = useState(todayISO());

  const data = useMemo(() => {
    if (!c) return null;
    const balance = customerBalance(db, c.id);
    const ms = monthSummary(db, c.id, monthNow());
    const payments = db.payments.filter((p) => p.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const lastPay = payments[0];
    const milk = milkForMonth(db.milkEntries, db.milkRates, c.id, month);
    const purchases = db.purchases.filter((p) => p.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const charges = db.otherCharges.filter((o) => o.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const bills = db.bills.filter((b) => b.customerId === c.id).sort((a, b) => b.month.localeCompare(b.month));
    return { balance, ms, payments, lastPay, milk, purchases, charges, bills };
  }, [db, c, month]);

  const billMonths = useMemo(() => {
    const months: string[] = [];
    let m = monthNow();
    for (let i = 0; i < 6; i++) { months.push(m); m = addMonths(m, -1); }
    return months;
  }, [db.customers.length]);

  if (!c || !data) return <EmptyState title="Customer not found" action={<Btn onClick={() => nav("customers")}>Back to customers</Btn>} />;

  return (
    <div>
      <button onClick={() => nav("customers")} className="flex items-center gap-1.5 text-[13px] font-semibold text-pine-600 dark:text-pine-300 hover:underline mb-3"><ArrowLeft size={14} /> All customers</button>

      {/* header */}
      <Card className="overflow-hidden anim-rise">
        <div className="h-1.5 bg-gradient-to-r from-pine-600 via-pine-500 to-cream-500" />
        <div className="p-4 sm:p-5 flex flex-wrap gap-4 items-center">
          <Avatar name={c.name} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-bold text-xl">{c.name}</h1>
              <Badge tone="pine">{c.code}</Badge>
              <StatusBadge status={c.active ? "active" : "inactive"} />
              {c.loginEnabled && <Badge tone="info">portal login on</Badge>}
            </div>
            <p className="text-[13px] text-mute dark:text-dmute mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="inline-flex items-center gap-1 num"><Phone size={12} /> {c.mobile}</span>
              <span>· {c.address || "no address"}</span>
              {c.notes && <span className="text-cream-600 dark:text-cream-400">· {c.notes}</span>}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Current pending</p>
            <p className={`num font-display font-bold text-[28px] leading-tight ${data.balance > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(data.balance)}</p>
          </div>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <Btn variant="outline" onClick={() => setCardOpen(true)}>
              <CreditCard size={14} /> Khata Card
            </Btn>
            <Btn variant="soft" onClick={() => data.balance > 0 ? window.open(waLink(c.mobile, reminderMessage(db.settings, c, data.balance, monthNow())), "_blank") : toast(`${c.name} has no pending balance`, "info")}>
              <MessageCircle size={14} /> WhatsApp
            </Btn>
            {canDo("payments.record") && <Btn onClick={() => nav("sales", { tab: "payments", customer: c.id })}><Wallet size={14} /> Add payment</Btn>}
            {canDo("purchases.record") && <Btn variant="cream" onClick={() => nav("sales", { tab: "purchases", customer: c.id })}><ShoppingCart size={14} /> Add purchase</Btn>}
          </div>
        </div>
      </Card>

      <div className="mt-4">
        <Tabs active={tab} onChange={setTab} tabs={[
          { id: "overview", label: "Overview" }, { id: "milk", label: "Milk", icon: undefined },
          { id: "purchases", label: "Purchases" }, { id: "payments", label: "Payments" },
          { id: "bills", label: "Bills" }, { id: "ledger", label: "Ledger" },
        ]} />
      </div>

      {tab === "overview" && (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3 mt-4 stagger">
          <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Current month total</p><p className="num font-display font-bold text-xl mt-1">{inr(data.ms.chargesTotal)}</p><p className="text-[11px] text-mute mt-1">{monthLabel(monthNow())}</p></Card>
          <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Previous balance</p><p className="num font-display font-bold text-xl mt-1">{inr(data.ms.previousBalance)}</p><p className="text-[11px] text-mute mt-1">before this month</p></Card>
          <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Paid this month</p><p className="num font-display font-bold text-xl mt-1 text-ok-600">{inr(data.ms.paymentsAmount)}</p><p className="text-[11px] text-mute mt-1">{db.payments.filter((p) => p.customerId === c.id && p.date.startsWith(monthNow())).length} payments</p></Card>
          <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Last payment</p><p className="num font-display font-bold text-xl mt-1">{data.lastPay ? inr(data.lastPay.amount) : "—"}</p><p className="text-[11px] text-mute mt-1">{data.lastPay ? `${fmtDateFull(data.lastPay.date)} · ${METHOD_LABEL[data.lastPay.method]}` : "no payments yet"}</p></Card>

          <Card className="md:col-span-2 lg:col-span-4">
            <CardHead title="Recent transactions" sub="Latest ledger activity across milk, products, charges and payments" right={
              <Btn size="sm" variant="outline" onClick={() => setStmtOpen(true)}><CalendarRange size={13} /> Statement</Btn>} />
            <TableWrap className="!border-0 !shadow-none">
              <table className="tbl">
                <thead><tr><th>Date</th><th>Particulars</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="text-right">Balance</th></tr></thead>
                <tbody>
                  {customerLedger(db, c.id).slice(-8).reverse().map((r, i) => (
                    <tr key={i}>
                      <td className="num text-xs whitespace-nowrap">{r.type === "opening" ? "—" : fmtDateFull(r.date)}</td>
                      <td>{r.description}</td>
                      <td className="num text-right">{r.debit ? inr(r.debit) : ""}</td>
                      <td className="num text-right text-ok-600">{r.credit ? inr(r.credit) : ""}</td>
                      <td className="num text-right font-semibold">{inr(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </Card>
        </div>
      )}

      {tab === "milk" && (
        <Card className="mt-4">
          <CardHead title="Daily milk record" sub={`${qty(data.milk.litres)} L · ${data.milk.absents} absent days · ${inr(data.milk.amount)} for the month`} right={<MonthNav month={month} onChange={setMonth} />} />
          <TableWrap className="!border-0 !shadow-none" maxHeight="420px">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Weekday</th><th className="text-right">Qty (L)</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {(() => {
                  const entries = db.milkEntries.filter((e) => e.customerId === c.id && e.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
                  if (!entries.length) return <tr><td colSpan={5}><EmptyState title="No milk entries this month" sub="Entries appear as soon as the daily milk round is recorded." /></td></tr>;
                  return entries.map((e) => (
                    <tr key={e.id}>
                      <td className="num">{fmtDateFull(e.date)}</td>
                      <td className="text-[12px] text-mute">{new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long" })}</td>
                      <td className="text-right">{e.absent ? <Badge tone="bad">Absent</Badge> : <span className="num font-semibold">{qty(e.qty)} L</span>}</td>
                      <td className="num text-right text-mute">₹{e.rate}/L</td>
                      <td className="num text-right font-semibold">{inr(e.amount)}</td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}

      {tab === "purchases" && (
        <Card className="mt-4">
          <CardHead title="Product purchases" sub="Prices are snapshots — old purchases always keep their original rate"
            right={canDo("purchases.record") && <Btn size="sm" onClick={() => nav("sales", { tab: "purchases", customer: c.id })}><Plus size={13} /> Add</Btn>} />
          <TableWrap className="!border-0 !shadow-none" maxHeight="420px">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Product</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {data.purchases.map((p) => (
                  <tr key={p.id}><td className="num text-xs">{fmtDateFull(p.date)}</td><td>{p.productName}</td><td className="num text-right">{p.qty} {p.unit}</td><td className="num text-right">₹{p.unitPrice}</td><td className="num text-right font-semibold">{inr(p.amount)}</td></tr>
                ))}
                {data.purchases.length === 0 && <tr><td colSpan={5}><EmptyState title="No purchases yet" /></td></tr>}
              </tbody>
            </table>
          </TableWrap>
          {data.charges.length > 0 && (
            <div className="px-4 pb-4 pt-1">
              <p className="lbl">Other charges</p>
              {data.charges.map((o) => (
                <div key={o.id} className="flex justify-between text-[13px] py-1.5 border-b border-line dark:border-dline last:border-0">
                  <span>{o.description} <span className="text-mute text-[11px]">· {fmtDateFull(o.date)}</span></span><span className="num font-semibold">{inr(o.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "payments" && (
        <Card className="mt-4">
          <CardHead title="Payment history" sub="Tap a payment to view or print its receipt"
            right={canDo("payments.record") && <Btn size="sm" onClick={() => nav("sales", { tab: "payments", customer: c.id })}><Plus size={13} /> Record payment</Btn>} />
          <TableWrap className="!border-0 !shadow-none" maxHeight="420px">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {data.payments.map((p) => {
                  const rem = customerBalance(db, c.id, p.date);
                  const prev = rem + p.amount;
                  return (
                    <tr key={p.id} className="cursor-pointer" onClick={() => setReceipt({ p, prev, rem })}>
                      <td className="num text-xs">{fmtDateFull(p.date)}</td>
                      <td><span className="inline-flex items-center gap-1.5">{p.method === "upi" ? <Smartphone size={13} className="text-info-500" /> : p.method === "bank" ? <Landmark size={13} className="text-info-500" /> : <Banknote size={13} className="text-ok-600" />}{METHOD_LABEL[p.method]}</span></td>
                      <td className="num text-xs text-mute">{p.ref || "—"}</td>
                      <td className="num text-right font-bold text-ok-600">+{inr(p.amount)}</td>
                    </tr>
                  );
                })}
                {data.payments.length === 0 && <tr><td colSpan={4}><EmptyState title="No payments recorded" /></td></tr>}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}

      {tab === "bills" && (
        <Card className="mt-4">
          <CardHead title="Monthly bills" sub="Bills are permanent snapshots — regenerating updates them with latest entries" />
          <div className="px-2 pb-2 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {billMonths.map((m) => {
              const b = data.bills.find((x) => x.month === m);
              const live = b ? billLive(db, b) : null;
              return (
                <div key={m} className="rounded-[12px] border border-line dark:border-dline p-3.5 flex flex-col gap-2 hover:border-pine-400 transition-colors">
                  <div className="flex items-center justify-between">
                    <p className="font-display font-semibold text-sm">{monthLabel(m)}</p>
                    {live ? <StatusBadge status={live.status} /> : <Badge tone="neutral">Not generated</Badge>}
                  </div>
                  {b ? (
                    <>
                      <div className="text-[12px] space-y-0.5 text-mute dark:text-dmute">
                        <p>Milk {b.milkLitres} L · Products {inr(b.purchasesAmount)}</p>
                        <p>Total <b className="num text-ink dark:text-dink">{inr(b.total)}</b> · Paid <b className="num text-ok-600">{inr(live!.paid)}</b></p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`num font-bold ${live!.remaining > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(Math.max(0, live!.remaining))} due</span>
                        <div className="flex gap-1.5">
                          <Btn size="xs" variant="outline" onClick={() => setViewBill(b)}><FileText size={11} /> View</Btn>
                          {canDo("bills.manage") && <Btn size="xs" variant="ghost" onClick={() => generateBills(m, c.id)}>↻</Btn>}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] text-mute">No bill yet for this month</span>
                      {canDo("bills.manage") && <Btn size="xs" onClick={() => generateBills(m, c.id)}><Plus size={11} /> Generate</Btn>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {tab === "ledger" && (
        <Card className="mt-4">
          <CardHead title="Complete ledger" sub="Previous balance + milk + products + charges − payments"
            right={<Btn size="sm" variant="outline" onClick={() => setStmtOpen(true)}><CalendarRange size={13} /> Date-range statement</Btn>} />
          <TableWrap className="!border-0 !shadow-none" maxHeight="480px">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Particulars</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="text-right">Balance</th></tr></thead>
              <tbody>
                {customerLedger(db, c.id).map((r, i) => (
                  <tr key={i} className={r.type === "opening" ? "bg-cream-100/60 dark:bg-cream-500/10" : ""}>
                    <td className="num text-xs whitespace-nowrap">{r.type === "opening" ? "OPENING" : fmtDateFull(r.date)}</td>
                    <td>{r.description}</td>
                    <td className="num text-right">{r.debit ? inr(r.debit) : ""}</td>
                    <td className="num text-right text-ok-600">{r.credit ? inr(r.credit) : ""}</td>
                    <td className={`num text-right font-bold ${r.balance > 0 ? "" : "text-ok-600"}`}>{inr(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}

      {viewBill && <BillModal bill={viewBill} customer={c} settings={db.settings} onClose={() => setViewBill(null)} />}
      {receipt && <ReceiptModal payment={receipt.p} customer={c} settings={db.settings} prevBalance={receipt.prev} remaining={receipt.rem} onClose={() => setReceipt(null)} />}
      {stmtOpen && (() => {
        const rows = customerLedger(db, c.id, stmtFrom, stmtTo);
        const opening = rows[0].balance;
        const closing = rows[rows.length - 1].balance;
        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
            <div className="absolute inset-0 bg-pine-950/55 anim-fade no-print" onClick={() => setStmtOpen(false)} />
            <div className="relative card anim-pop w-full sm:max-w-md p-5">
              <h3 className="font-display font-semibold text-[16px]">Statement date range</h3>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <label><span className="lbl">From</span><input type="date" className="inp" value={stmtFrom} onChange={(e) => setStmtFrom(e.target.value)} /></label>
                <label><span className="lbl">To</span><input type="date" className="inp" value={stmtTo} onChange={(e) => setStmtTo(e.target.value)} /></label>
              </div>
              <div className="flex justify-between text-[13px] mt-4">
                <span>Opening <b className="num">{inr(opening)}</b></span>
                <span>Closing <b className="num">{inr(closing)}</b></span>
              </div>
              <div className="flex justify-end gap-2 mt-5">
                <Btn variant="outline" onClick={() => setStmtOpen(false)}>Cancel</Btn>
                <Btn onClick={() => { setStmtOpen(false); setStmtView(true); }}>Continue</Btn>
              </div>
            </div>
          </div>
        );
      })()}
      {stmtView && (() => {
        const rows = customerLedger(db, c.id, stmtFrom, stmtTo);
        return <StatementModal rows={rows} customer={c} settings={db.settings} from={stmtFrom} to={stmtTo} opening={rows[0].balance} closing={rows[rows.length - 1].balance} onClose={() => setStmtView(false)} />;
      })()}
      <Modal open={cardOpen} onClose={() => setCardOpen(false)} title={`${c.name} — Khata Pass`} sub="Interactive verified store membership card">
        <div className="flex justify-center py-2">
          <ReflectiveCard
            name={c.name}
            role={c.defaultMilkQty > 0 ? `Daily Plan: ${c.defaultMilkQty} L/day` : "General Store Member"}
            badge={db.settings.shopName}
            status={c.active ? "Active" : "Inactive"}
            statusColor={c.active ? "#22c55e" : "#94a3b8"}
            idLabel="Account Code & Mobile"
            idValue={`${c.code} · ${c.mobile}`}
            theme={theme}
            tint={theme === "dark" ? "#a7f3d0" : "#ffffff"}
            width={320}
            height={300}
            radius={20}
          />
        </div>
      </Modal>
    </div>
  );
}
