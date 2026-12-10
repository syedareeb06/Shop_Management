import { Printer, MessageCircle, FileSpreadsheet, Phone, Milk, ShoppingBag, PlusCircle } from "lucide-react";
import { Modal, Btn, Badge, StatusBadge } from "./ui";
import type { Bill, Customer, Payment, Settings, LedgerRow } from "../lib/types";
import { inr, fmtDateFull, waLink, billMessage, receiptMessage, statementMessage, METHOD_LABEL } from "../lib/format";
import { monthLabel } from "../lib/calc";
import { exportXLSX } from "../lib/excel";

function DocHeader({ s, title, meta }: { s: Settings; title: string; meta: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b-2 border-pine-800/20 dark:border-dline">
      <div>
        <p className="font-display font-bold text-xl tracking-tight">{s.shopName}</p>
        <p className="text-[12px] text-mute dark:text-dmute mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>{s.address}</span>
          <span className="inline-flex items-center gap-1 num"><Phone size={11} /> {s.mobile}</span>
        </p>
      </div>
      <div className="text-left sm:text-right">
        <Badge tone="pine" className="!text-[10.5px] !tracking-widest">{title}</Badge>
        <p className="text-[12px] text-mute dark:text-dmute num mt-1 font-medium">{meta}</p>
      </div>
    </div>
  );
}

const PrintActions = ({ onPrint, wa, onExcel }: { onPrint: () => void; wa?: string; onExcel?: () => void }) => (
  <div className="flex flex-wrap gap-2 mt-5 pt-3 border-t border-line dark:border-dline no-print">
    <Btn onClick={onPrint}><Printer size={14} /> Print / Save PDF</Btn>
    {wa && <Btn variant="soft" onClick={() => window.open(wa, "_blank")}><MessageCircle size={14} /> Share on WhatsApp</Btn>}
    {onExcel && <Btn variant="outline" onClick={onExcel}><FileSpreadsheet size={14} /> Export Excel</Btn>}
    <span className="ml-auto text-[11px] text-mute dark:text-dmute self-center">Select “Save as PDF” in print dialog</span>
  </div>
);

/* ---------------- BILL ---------------- */
export function BillModal({ bill, customer, settings, onClose }: { bill: Bill; customer: Customer; settings: Settings; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} wide printable title={`Bill — ${monthLabel(bill.month)}`} sub={`${customer.name} · ${customer.code} · generated ${fmtDateFull(bill.generatedAt)}`}>
      <DocHeader s={settings} title="MONTHLY INVOICE" meta={monthLabel(bill.month)} />
      <div className="grid sm:grid-cols-2 gap-2 rounded-[10px] bg-paper/70 dark:bg-dcard2 px-3.5 py-2.5 text-[13px] mb-4 border border-line dark:border-dline">
        <div><span className="text-mute dark:text-dmute">Billed To:</span> <b>{customer.name}</b> <span className="num text-xs text-mute">({customer.code})</span></div>
        <div className="sm:text-right"><span className="text-mute dark:text-dmute">Mobile:</span> <span className="num font-medium">{customer.mobile}</span></div>
      </div>

      <section className="mb-4">
        <p className="lbl flex items-center gap-1.5"><Milk size={12} className="text-pine-600" /> Milk Deliveries — {bill.milkLitres} L · {bill.absentDays} absent day{bill.absentDays === 1 ? "" : "s"}</p>
        <div className="rounded-[10px] border border-line dark:border-dline overflow-hidden">
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-2 text-[12px] max-h-28 overflow-y-auto">
            {bill.milkDays.map((d) => (
              <span key={d.date} className="num text-inksoft dark:text-dmute">
                {d.date.slice(8, 10)}: <b className="text-ink dark:text-dink">{d.qty}L×₹{d.rate}</b>
              </span>
            ))}
            {bill.milkDays.length === 0 && <span className="text-mute">No milk deliveries recorded this month</span>}
          </div>
          <div className="flex justify-between px-3 py-2 bg-pine-50 dark:bg-pine-900/25 text-[13px] font-semibold border-t border-line dark:border-dline">
            <span>Milk Subtotal</span><span className="num">{inr(bill.milkAmount)}</span>
          </div>
        </div>
      </section>

      <section className="mb-4">
        <p className="lbl flex items-center gap-1.5"><ShoppingBag size={12} className="text-pine-600" /> Product Purchases</p>
        <div className="rounded-[10px] border border-line dark:border-dline overflow-hidden">
          <table className="tbl">
            <thead><tr><th>Item</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {bill.purchases.map((p, i) => (
                <tr key={i}><td>{p.name}</td><td className="num text-right">{p.qty} {p.unit}</td><td className="num text-right">₹{p.unitPrice}</td><td className="num text-right font-semibold">{inr(p.amount)}</td></tr>
              ))}
              {bill.purchases.length === 0 && <tr><td colSpan={4} className="text-mute text-center">No product purchases</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {bill.others.length > 0 && (
        <section className="mb-4">
          <p className="lbl flex items-center gap-1.5"><PlusCircle size={12} className="text-pine-600" /> Other Charges</p>
          <div className="rounded-[10px] border border-line dark:border-dline overflow-hidden">
            {bill.others.map((o, i) => (
              <div key={i} className="flex justify-between text-[13px] px-3 py-2 border-b border-line dark:border-dline last:border-0">
                <span>{o.description}</span><span className="num font-semibold">{inr(o.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="rounded-[10px] border border-pine-300 dark:border-pine-800 overflow-hidden">
        <div className="px-3.5 py-2 flex justify-between text-[13px] border-b border-line dark:border-dline"><span>Previous balance</span><span className="num">{inr(bill.previousBalance)}</span></div>
        <div className="px-3.5 py-2 flex justify-between text-[13px] border-b border-line dark:border-dline"><span>Milk</span><span className="num">{inr(bill.milkAmount)}</span></div>
        <div className="px-3.5 py-2 flex justify-between text-[13px] border-b border-line dark:border-dline"><span>Products</span><span className="num">{inr(bill.purchasesAmount)}</span></div>
        <div className="px-3.5 py-2 flex justify-between text-[13px] border-b border-line dark:border-dline"><span>Other charges</span><span className="num">{inr(bill.othersAmount)}</span></div>
        <div className="px-3.5 py-2 flex justify-between text-[13px] font-bold border-b border-line dark:border-dline bg-pine-50 dark:bg-pine-900/25"><span>Invoice Total</span><span className="num">{inr(bill.total)}</span></div>
        <div className="px-3.5 py-2 flex justify-between text-[13px] text-ok-600 border-b border-line dark:border-dline"><span>Payments Applied ({bill.payments.length})</span><span className="num">− {inr(bill.paymentsAmount)}</span></div>
        <div className="px-3.5 py-2.5 flex justify-between items-center font-bold text-[15px] bg-cream-100/80 dark:bg-cream-500/15">
          <span>Balance Due</span><span className="num">{inr(Math.max(0, bill.pending))}</span>
        </div>
      </div>
      <p className="text-[11px] text-mute dark:text-dmute mt-3 text-center">Computer-generated invoice issued by {settings.shopName} via ShopKhata Digital Ledger.</p>

      <PrintActions
        onPrint={() => window.print()}
        wa={waLink(customer.mobile, billMessage(settings, customer, bill))}
        onExcel={() => exportXLSX(`bill-${customer.code}-${bill.month}`, [{
          name: "Bill",
          rows: [
            { Item: "Previous balance", Amount: bill.previousBalance },
            { Item: `Milk (${bill.milkLitres} L)`, Amount: bill.milkAmount },
            ...bill.purchases.map((p) => ({ Item: `${p.name} — ${p.qty} ${p.unit} × ₹${p.unitPrice}`, Amount: p.amount })),
            ...bill.others.map((o) => ({ Item: o.description, Amount: o.amount })),
            { Item: "BILL TOTAL", Amount: bill.total },
            ...bill.payments.map((p) => ({ Item: `Payment ${p.date} (${p.method})`, Amount: -p.amount })),
            { Item: "PENDING", Amount: Math.max(0, bill.pending) },
          ],
        }])}
      />
    </Modal>
  );
}

/* ---------------- RECEIPT ---------------- */
export function ReceiptModal({ payment, customer, settings, prevBalance, remaining, onClose }: {
  payment: Payment; customer: Customer; settings: Settings; prevBalance: number; remaining: number; onClose: () => void;
}) {
  return (
    <Modal open onClose={onClose} printable title="Payment receipt" sub={`${customer.name} · ${fmtDateFull(payment.date)}`}>
      <DocHeader s={settings} title="PAYMENT RECEIPT" meta={fmtDateFull(payment.date)} />
      <div className="space-y-2.5 text-[13.5px]">
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Received from</span><b>{customer.name} ({customer.code})</b></div>
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Mobile</span><span className="num">{customer.mobile}</span></div>
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Method</span><span>{METHOD_LABEL[payment.method]}{payment.ref ? ` · ${payment.ref}` : ""}</span></div>
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Recorded by</span><span>{payment.by}</span></div>
      </div>
      <div className="mt-4 rounded-[10px] border-2 border-dashed border-pine-300 dark:border-pine-700 p-4 text-center">
        <p className="text-[11px] uppercase tracking-widest text-mute dark:text-dmute font-bold">Amount received</p>
        <p className="num font-display font-bold text-3xl text-pine-700 dark:text-pine-300 mt-1">{inr(payment.amount)}</p>
      </div>
      <div className="mt-4 space-y-1.5 text-[13px]">
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Balance before payment</span><span className="num">{inr(prevBalance)}</span></div>
        <div className="flex justify-between font-bold"><span>Balance after payment</span><span className={`num ${remaining > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(remaining)}</span></div>
      </div>
      {remaining <= 0 && <p className="text-center text-[12px] font-semibold text-ok-600 mt-3">✓ Account fully settled — thank you!</p>}
      <PrintActions onPrint={() => window.print()} wa={waLink(customer.mobile, receiptMessage(settings, customer, payment, prevBalance, remaining))} />
    </Modal>
  );
}

/* ---------------- STATEMENT ---------------- */
export function StatementModal({ rows, customer, settings, from, to, opening, closing, onClose }: {
  rows: LedgerRow[]; customer: Customer; settings: Settings; from: string; to: string; opening: number; closing: number; onClose: () => void;
}) {
  return (
    <Modal open onClose={onClose} wide printable title={`Statement — ${customer.name}`} sub={`${fmtDateFull(from)} → ${fmtDateFull(to)}`}>
      <DocHeader s={settings} title="ACCOUNT STATEMENT" meta={`${fmtDateFull(from)} – ${fmtDateFull(to)}`} />
      <div className="flex justify-between text-[13px] mb-2"><span>Customer: <b>{customer.name}</b> ({customer.code})</span><span className="num">{customer.mobile}</span></div>
      <table className="tbl">
        <thead><tr><th>Date</th><th>Particulars</th><th className="text-right">Debit (₹)</th><th className="text-right">Credit (₹)</th><th className="text-right">Balance</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="num text-xs whitespace-nowrap">{r.type === "opening" ? "—" : fmtDateFull(r.date)}</td>
              <td>{r.description}</td>
              <td className="num text-right">{r.debit ? inr(r.debit) : ""}</td>
              <td className="num text-right text-ok-600">{r.credit ? inr(r.credit) : ""}</td>
              <td className={`num text-right font-semibold ${r.balance > 0 ? "" : "text-ok-600"}`}>{inr(r.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-[10px] bg-pine-50 dark:bg-pine-900/25 px-3 py-2 text-[13px] flex justify-between"><span>Opening balance</span><span className="num font-bold">{inr(opening)}</span></div>
        <div className={`rounded-[10px] px-3 py-2 text-[13px] flex justify-between ${closing > 0 ? "bg-bad-100 dark:bg-bad-500/15" : "bg-ok-100 dark:bg-ok-500/15"}`}>
          <span>Closing balance</span><span className="num font-bold">{inr(closing)}</span>
        </div>
      </div>
      <PrintActions
        onPrint={() => window.print()}
        wa={waLink(customer.mobile, statementMessage(settings, customer, from, to, opening, closing))}
        onExcel={() => exportXLSX(`statement-${customer.code}`, [{ name: "Statement", rows: rows.map((r) => ({ Date: r.date, Particulars: r.description, Debit: r.debit || "", Credit: r.credit || "", Balance: r.balance })) }])}
      />
    </Modal>
  );
}

export { StatusBadge };
