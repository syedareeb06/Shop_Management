import { useMemo, useState } from "react";
import { Plus, ShoppingCart, Wallet, Receipt as ReceiptIcon, Sparkles } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, Tabs, SearchBox, Modal, Field, TableWrap, Pagination, MonthNav, Money } from "../components/ui";
import { ReceiptModal } from "../components/docmodals";
import { inr, qty, fmtDateFull, METHOD_LABEL } from "../lib/format";
import { customerBalance, monthNow, monthLabel, shiftDate, todayISO } from "../lib/calc";
import type { Payment, PayMethod } from "../lib/types";

function CartModal({ open, onClose, presetCustomer }: { open: boolean; onClose: () => void; presetCustomer?: string }) {
  const db = useDb();
  const { addPurchase, toast } = useApp();
  const [customerId, setCustomerId] = useState(presetCustomer ?? "");
  const [date, setDate] = useState(todayISO());
  const [lines, setLines] = useState<{ productId: string; qty: number; price: number }[]>([{ productId: db.products[0]?.id ?? "", qty: 1, price: db.products[0]?.price ?? 0 }]);
  const c = db.customers.find((x) => x.id === customerId);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);

  const setLine = (i: number, patch: Partial<(typeof lines)[number]>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = () => {
    if (!customerId) { toast("Select a customer first", "bad"); return; }
    const valid = lines.filter((l) => l.productId && l.qty > 0);
    if (!valid.length) { toast("Add at least one item with a quantity", "bad"); return; }
    let okCount = 0;
    for (const l of valid) if (addPurchase({ customerId, productId: l.productId, qty: l.qty, date, unitPrice: l.price })) okCount++;
    if (okCount) onClose();
  };

  return (
    <Modal open={open} onClose={onClose} wide title="Add products to customer" sub="Amount = qty × rate, added straight to the customer's ledger and deducted from stock">
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Customer" className="sm:col-span-2">
          <select className="inp" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">— select customer —</option>
            {db.customers.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name} · {x.code}</option>)}
          </select>
        </Field>
        <Field label="Date"><input type="date" className="inp" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      {c && <p className="text-[12px] text-mute dark:text-dmute mt-2">Current pending for {c.name}: <b className="num text-bad-600 dark:text-red-300">{inr(customerBalance(db, c.id))}</b></p>}

      <div className="mt-4 space-y-2">
        {lines.map((l, i) => {
          const p = db.products.find((x) => x.id === l.productId);
          return (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_86px_96px_100px_36px] gap-2 items-center p-2 sm:p-0 rounded-lg bg-paper/50 sm:bg-transparent dark:bg-dcard2/40 sm:dark:bg-transparent">
              <select aria-label="Product" className="inp col-span-2 sm:col-span-1" value={l.productId} onChange={(e) => { const np = db.products.find((x) => x.id === e.target.value); setLine(i, { productId: e.target.value, price: np?.price ?? l.price }); }}>
                {db.products.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name} — {inr(x.price)}/{x.unit} ({qty(x.stock)} left)</option>)}
              </select>
              <input type="number" step="0.25" min="0" aria-label="Quantity" className="inp num" value={l.qty} onChange={(e) => setLine(i, { qty: +e.target.value || 0 })} />
              <input type="number" aria-label="Unit price" className="inp num" value={l.price} onChange={(e) => setLine(i, { price: +e.target.value || 0 })} title="Unit price (editable — saved as snapshot)" />
              <span className="num font-bold text-right text-[14px]">{inr(l.qty * l.price)}</span>
              <button type="button" aria-label={`Remove line ${i + 1}`} className="p-2 rounded-lg text-bad-500 hover:bg-bad-100 dark:hover:bg-bad-500/15 disabled:opacity-30 justify-self-end cursor-pointer" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>✕</button>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between mt-3">
        <Btn size="sm" variant="soft" onClick={() => { const np = db.products.find((x) => x.active && !lines.some((l) => l.productId === x.id)); setLines((ls) => [...ls, { productId: np?.id ?? db.products[0].id, qty: 1, price: np?.price ?? 0 }]); }}>
          <Plus size={13} /> Add line
        </Btn>
        <div className="text-right">
          <p className="text-[11px] uppercase tracking-widest text-mute font-bold">Total</p>
          <p className="num font-display font-bold text-2xl">{inr(total)}</p>
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-4">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={save}><ShoppingCart size={14} /> Save to ledger</Btn>
      </div>
    </Modal>
  );
}

function ChargeModal({ open, onClose, presetCustomer }: { open: boolean; onClose: () => void; presetCustomer?: string }) {
  const db = useDb();
  const addOtherCharge = useApp((s) => s.addOtherCharge);
  const [f, setF] = useState({ customerId: presetCustomer ?? "", description: "", amount: 0, date: todayISO(), note: "" });
  return (
    <Modal open={open} onClose={onClose} title="Add other charge" sub="Delivery charges, special items, service charges…">
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Customer" className="sm:col-span-2">
          <select className="inp" value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}>
            <option value="">— select customer —</option>
            {db.customers.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name} · {c.code}</option>)}
          </select>
        </Field>
        <Field label="Description" className="sm:col-span-2"><input className="inp" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Delivery charge" autoFocus /></Field>
        <Field label="Amount (₹)"><input type="number" className="inp" value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value || 0 })} /></Field>
        <Field label="Date"><input type="date" className="inp" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Note" className="sm:col-span-2"><input className="inp" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (addOtherCharge(f)) onClose(); }}>Add charge</Btn>
      </div>
    </Modal>
  );
}

function PaymentModal({ open, onClose, presetCustomer }: { open: boolean; onClose: () => void; presetCustomer?: string }) {
  const db = useDb();
  const addPayment = useApp((s) => s.addPayment);
  const [f, setF] = useState(() => ({
    customerId: presetCustomer ?? "",
    amount: presetCustomer ? Math.max(0, customerBalance(db, presetCustomer)) : 0,
    method: "cash" as PayMethod, date: todayISO(), ref: "", note: "",
  }));
  const c = db.customers.find((x) => x.id === f.customerId);
  const bal = c ? customerBalance(db, c.id) : 0;
  return (
    <Modal open={open} onClose={onClose} title="Record payment" sub="Reduces the customer's pending balance immediately">
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Customer" className="sm:col-span-2">
          <select className="inp" value={f.customerId} onChange={(e) => {
            const nc = db.customers.find((x) => x.id === e.target.value);
            setF({ ...f, customerId: e.target.value, amount: nc ? Math.max(0, customerBalance(db, nc.id)) : f.amount });
          }}>
            <option value="">— select customer —</option>
            {db.customers.filter((x) => x.active || customerBalance(db, x.id) !== 0).map((x) => <option key={x.id} value={x.id}>{x.name} · pending {inr(customerBalance(db, x.id))}</option>)}
          </select>
        </Field>
        <Field label="Amount (₹)" hint={c ? (f.amount >= bal && bal > 0 ? "Full settlement" : `Pending is ${inr(bal)} — partial payments allowed`) : undefined}>
          <input type="number" className="inp" value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value || 0 })} />
        </Field>
        <Field label="Date"><input type="date" className="inp" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Method">
          <select className="inp" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PayMethod })}>
            <option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank transfer</option><option value="other">Other</option>
          </select>
        </Field>
        <Field label="Reference no."><input className="inp" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} placeholder="UPI / NEFT ref (optional)" /></Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (addPayment(f)) onClose(); }}><Wallet size={14} /> Save payment</Btn>
      </div>
    </Modal>
  );
}

export default function Transactions() {
  const db = useDb();
  const { params, canDo } = useApp();
  const [tab, setTab] = useState(params.tab ?? "purchases");
  const [month, setMonth] = useState(monthNow());
  const [q, setQ] = useState("");
  const [custFilter, setCustFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<null | "cart" | "charge" | "pay">(() =>
    params.customer ? (params.tab === "payments" ? "pay" : params.tab === "charges" ? "charge" : "cart") : null
  );
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const per = 12;

  const custName = (id: string) => db.customers.find((c) => c.id === id)?.name ?? "unknown";
  const match = (customerId: string, text: string) => {
    const s = q.trim().toLowerCase();
    if (custFilter !== "all" && customerId !== custFilter) return false;
    if (s && !custName(customerId).toLowerCase().includes(s) && !text.toLowerCase().includes(s)) return false;
    return true;
  };

  const purchases = useMemo(() => db.purchases.filter((p) => p.date.startsWith(month) && match(p.customerId, p.productName)).sort((a, b) => b.date.localeCompare(a.date)), [db, month, q, custFilter]);
  const charges = useMemo(() => db.otherCharges.filter((o) => o.date.startsWith(month) && match(o.customerId, o.description)).sort((a, b) => b.date.localeCompare(a.date)), [db, month, q, custFilter]);
  const payments = useMemo(() => db.payments.filter((p) => p.date.startsWith(month) && match(p.customerId, p.method + p.ref)).sort((a, b) => b.date.localeCompare(a.date)), [db, month, q, custFilter]);

  const monthPurchases = purchases.reduce((s, p) => s + p.amount, 0);
  const monthPayments = payments.reduce((s, p) => s + p.amount, 0);

  return (
    <div>
      <PageHead title="Sales & Payments" sub={`${monthLabel(month)} · products ${inr(monthPurchases)} · received ${inr(monthPayments)}`}>
        {canDo("charges.record") && <Btn variant="outline" onClick={() => setModal("charge")}><Sparkles size={14} /> Other charge</Btn>}
        {canDo("payments.record") && <Btn variant="soft" onClick={() => setModal("pay")}><Wallet size={14} /> Record payment</Btn>}
        {canDo("purchases.record") && <Btn onClick={() => setModal("cart")}><ShoppingCart size={14} /> Add purchase</Btn>}
      </PageHead>

      <div className="flex flex-wrap items-center gap-2">
        <Tabs active={tab} onChange={(t) => { setTab(t); setPage(1); }} tabs={[
          { id: "purchases", label: "Product Purchases", icon: ShoppingCart },
          { id: "charges", label: "Other Charges" },
          { id: "payments", label: "Payments", icon: Wallet },
        ]} />
      </div>

      <div className="flex flex-wrap gap-2 mt-4 items-center">
        <MonthNav month={month} onChange={(m) => { setMonth(m); setPage(1); }} />
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search customer / item…" className="w-full sm:w-[220px]" />
        <select className="inp !w-auto" value={custFilter} onChange={(e) => { setCustFilter(e.target.value); setPage(1); }}>
          <option value="all">All customers</option>
          {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {tab === "purchases" && (
        <TableWrap className="mt-3">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Customer</th><th>Product</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {purchases.slice((page - 1) * per, page * per).map((p) => (
                <tr key={p.id}>
                  <td className="num text-xs whitespace-nowrap">{fmtDateFull(p.date)}</td>
                  <td className="font-semibold">{custName(p.customerId)}</td>
                  <td>{p.productName}</td>
                  <td className="num text-right">{p.qty} {p.unit}</td>
                  <td className="num text-right">₹{p.unitPrice}</td>
                  <td className="num text-right font-bold">{inr(p.amount)}</td>
                </tr>
              ))}
              {purchases.length === 0 && <tr><td colSpan={6}><div className="py-12 text-center text-sm text-mute">No purchases in {monthLabel(month)} for this filter.</div></td></tr>}
            </tbody>
          </table>
          <div className="px-4"><Pagination page={page} setPage={setPage} total={purchases.length} per={per} /></div>
        </TableWrap>
      )}

      {tab === "charges" && (
        <TableWrap className="mt-3">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Customer</th><th>Description</th><th>Note</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {charges.map((o) => (
                <tr key={o.id}>
                  <td className="num text-xs whitespace-nowrap">{fmtDateFull(o.date)}</td>
                  <td className="font-semibold">{custName(o.customerId)}</td>
                  <td>{o.description}</td>
                  <td className="text-mute dark:text-dmute text-[12px]">{o.note || "—"}</td>
                  <td className="num text-right font-bold">{inr(o.amount)}</td>
                </tr>
              ))}
              {charges.length === 0 && <tr><td colSpan={5}><div className="py-12 text-center text-sm text-mute">No other charges this month.</div></td></tr>}
            </tbody>
          </table>
        </TableWrap>
      )}

      {tab === "payments" && (
        <TableWrap className="mt-3">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Customer</th><th>Method</th><th>Ref</th><th>By</th><th className="text-right">Amount</th><th className="text-right">Receipt</th></tr></thead>
            <tbody>
              {payments.slice((page - 1) * per, page * per).map((p) => (
                <tr key={p.id}>
                  <td className="num text-xs whitespace-nowrap">{fmtDateFull(p.date)}</td>
                  <td className="font-semibold">{custName(p.customerId)}</td>
                  <td><Badge tone={p.method === "cash" ? "ok" : p.method === "upi" ? "info" : "pine"}>{METHOD_LABEL[p.method]}</Badge></td>
                  <td className="num text-xs text-mute">{p.ref || "—"}</td>
                  <td className="text-[12px] text-mute">{p.by}</td>
                  <td className="num text-right font-bold text-ok-600">+{inr(p.amount)}</td>
                  <td className="text-right"><Btn size="xs" variant="outline" onClick={() => setReceipt(p)}><ReceiptIcon size={11} /> View</Btn></td>
                </tr>
              ))}
              {payments.length === 0 && <tr><td colSpan={7}><div className="py-12 text-center text-sm text-mute">No payments in {monthLabel(month)}.</div></td></tr>}
            </tbody>
          </table>
          <div className="px-4"><Pagination page={page} setPage={setPage} total={payments.length} per={per} /></div>
        </TableWrap>
      )}

      {modal === "cart" && <CartModal open onClose={() => setModal(null)} presetCustomer={params.customer} />}
      {modal === "charge" && <ChargeModal open onClose={() => setModal(null)} presetCustomer={params.customer} />}
      {modal === "pay" && <PaymentModal open onClose={() => setModal(null)} presetCustomer={params.customer} />}
      {receipt && (() => {
        const c = db.customers.find((x) => x.id === receipt.customerId);
        if (!c) return null;
        const rem = customerBalance(db, c.id, receipt.date);
        const prev = rem + receipt.amount;
        return <ReceiptModal payment={receipt} customer={c} settings={db.settings} prevBalance={prev} remaining={rem} onClose={() => setReceipt(null)} />;
      })()}
    </div>
  );
}
