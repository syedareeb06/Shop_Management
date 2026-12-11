import { Printer, MessageCircle, FileSpreadsheet, Phone, Milk, ShoppingBag, PlusCircle } from "lucide-react";
import { Modal, Btn, Badge, StatusBadge } from "./ui";
import type { Bill, Customer, Payment, Settings, LedgerRow, Supplier, MilkReceipt, DayCash } from "../lib/types";
import { inr, qty, fmtDateFull, waLink, billMessage, receiptMessage, statementMessage, METHOD_LABEL } from "../lib/format";
import { monthLabel } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import { openSafeExternal } from "../lib/sanitize";
import { useT } from "../lib/i18n";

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

const PrintActions = ({ onPrint, wa, onExcel }: { onPrint: () => void; wa?: string; onExcel?: () => void }) => {
  const { t } = useT();
  return (
    <div className="flex flex-wrap gap-2 mt-5 pt-3 border-t border-line dark:border-dline no-print">
      <Btn onClick={onPrint}><Printer size={14} /> {t("Print / Save PDF")}</Btn>
      {wa && <Btn variant="soft" onClick={() => openSafeExternal(wa)}><MessageCircle size={14} /> {t("Send WhatsApp")}</Btn>}
      {onExcel && <Btn variant="outline" onClick={onExcel}><FileSpreadsheet size={14} /> {t("Excel")}</Btn>}
      <span className="ml-auto text-[11px] text-mute dark:text-dmute self-center">Select “Save as PDF” in print dialog</span>
    </div>
  );
};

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

/* ---------------- SUPPLIER SLIP ---------------- */
export interface SupplierSlipRow {
  date: string;
  desc: string;
  debit: number;
  credit: number;
  balance: number;
}

export function SupplierSlipModal({ supplier, settings, rows, totalMilkL, totalBilled, totalPaid, pending, onClose }: {
  supplier: Supplier;
  settings: Settings;
  rows: SupplierSlipRow[];
  totalMilkL: number;
  totalBilled: number;
  totalPaid: number;
  pending: number;
  onClose: () => void;
}) {
  const waText = supplier.mobile
    ? `Assalamu Alaikum ${supplier.name} Ji,\n\n*${settings.shopName}* — Supplier Statement\n• Milk Supplied: ${qty(totalMilkL)} L\n• Total Billed: ${inr(totalBilled)}\n• Total Paid: ${inr(totalPaid)}\n• Balance Due: ${inr(pending)}\n\nJazakAllah Khair`
    : undefined;
  return (
    <Modal open onClose={onClose} wide printable title={`Supplier Slip — ${supplier.name}`} sub={`${supplier.code} · ${supplier.products || "Supplier account"}`}>
      <DocHeader s={settings} title="SUPPLIER STATEMENT / SLIP" meta={supplier.code} />
      <div className="grid sm:grid-cols-2 gap-2 rounded-[10px] bg-paper/70 dark:bg-dcard2 px-3.5 py-2.5 text-[13px] mb-4 border border-line dark:border-dline">
        <div><span className="text-mute dark:text-dmute">Supplier:</span> <b>{supplier.name}</b> <span className="num text-xs text-mute">({supplier.code})</span></div>
        <div className="sm:text-right"><span className="text-mute dark:text-dmute">Mobile:</span> <span className="num font-medium">{supplier.mobile || "—"}</span></div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
        <div className="rounded-[10px] bg-info-100 dark:bg-info-500/10 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Milk (L)</p><p className="num font-bold text-[15px]">{qty(totalMilkL)} L</p></div>
        <div className="rounded-[10px] bg-pine-50 dark:bg-pine-900/25 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Total Billed</p><p className="num font-bold text-[15px]">{inr(totalBilled)}</p></div>
        <div className="rounded-[10px] bg-ok-100 dark:bg-ok-500/10 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Paid</p><p className="num font-bold text-[15px] text-ok-600">{inr(totalPaid)}</p></div>
        <div className={`rounded-[10px] px-3 py-2 text-center ${pending > 0 ? "bg-bad-100 dark:bg-bad-500/10" : "bg-ok-100 dark:bg-ok-500/10"}`}><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Payable</p><p className="num font-bold text-[15px]">{inr(pending)}</p></div>
      </div>

      <table className="tbl">
        <thead><tr><th>Date</th><th>Particulars</th><th className="text-right">Billed (₹)</th><th className="text-right">Paid (₹)</th><th className="text-right">Balance</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="num text-xs whitespace-nowrap">{r.date.includes("-") ? fmtDateFull(r.date) : r.date}</td>
              <td>{r.desc}</td>
              <td className="num text-right">{r.debit ? inr(r.debit) : "—"}</td>
              <td className="num text-right text-ok-600">{r.credit ? inr(r.credit) : ""}</td>
              <td className={`num text-right font-bold ${r.balance > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(r.balance)}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5} className="text-center text-mute py-6">No supplier transactions recorded yet</td></tr>}
        </tbody>
      </table>

      <PrintActions
        onPrint={() => window.print()}
        wa={waText ? waLink(supplier.mobile, waText) : undefined}
        onExcel={() => exportXLSX(`supplier-${supplier.code}`, [{ name: "Supplier Slip", rows: rows.map((r) => ({ Date: r.date, Particulars: r.desc, Billed: r.debit || "", Paid: r.credit || "", Balance: r.balance })) }])}
      />
    </Modal>
  );
}

/* ---------------- MILK RECEIPT QUALITY SLIP ---------------- */
export function MilkReceiptSlipModal({ receipt, supplier, settings, onClose }: {
  receipt: MilkReceipt;
  supplier?: Supplier;
  settings: Settings;
  onClose: () => void;
}) {
  const due = Math.max(0, receipt.amount - receipt.paid);
  const supName = supplier?.name ?? "Supplier";
  const waText = supplier?.mobile
    ? `Assalamu Alaikum ${supName} Ji,\n\n*${settings.shopName}* — Milk Collection Slip (${fmtDateFull(receipt.date)}, ${receipt.shift})\n• Qty: ${qty(receipt.qty)} L @ ₹${receipt.rate}/L\n• Quality: Fat ${receipt.fat || "—"}% · SNF ${receipt.snf || "—"}% · Water ${receipt.water || 0}% · LRF ${receipt.lrf || "—"}\n• Amount: ${inr(receipt.amount)}\n• Paid: ${inr(receipt.paid)} (${METHOD_LABEL[receipt.method]})\n• Due: ${inr(due)}`
    : undefined;
  return (
    <Modal open onClose={onClose} printable title={`Milk Receipt Slip — ${supName}`} sub={`${fmtDateFull(receipt.date)} · ${receipt.shift}`}>
      <DocHeader s={settings} title="MILK COLLECTION SLIP" meta={`${fmtDateFull(receipt.date)} · ${receipt.shift.toUpperCase()}`} />
      <div className="space-y-2 text-[13.5px]">
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Supplier</span><b>{supName} {supplier ? `(${supplier.code})` : ""}</b></div>
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Quantity & Rate</span><span className="num font-semibold">{qty(receipt.qty)} L × ₹{receipt.rate}/L</span></div>
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Fat % / SNF %</span><span className="num font-semibold">{receipt.fat || "—"}% / {receipt.snf || "—"}%</span></div>
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Water % / LRF</span><span className="num">{receipt.water || "—"}% / {receipt.lrf || "—"}</span></div>
        {receipt.note && <div className="flex justify-between"><span className="text-mute dark:text-dmute">Note</span><span>{receipt.note}</span></div>}
      </div>
      <div className="mt-4 rounded-[10px] border-2 border-dashed border-pine-300 dark:border-pine-700 p-4 text-center">
        <p className="text-[11px] uppercase tracking-widest text-mute dark:text-dmute font-bold">Net Milk Value</p>
        <p className="num font-display font-bold text-2xl text-pine-700 dark:text-pine-300 mt-1">{inr(receipt.amount)}</p>
      </div>
      <div className="mt-4 space-y-1.5 text-[13px]">
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Paid Now ({METHOD_LABEL[receipt.method]})</span><span className="num text-ok-600 font-semibold">{inr(receipt.paid)}</span></div>
        <div className="flex justify-between font-bold"><span>Remaining Due</span><span className={`num ${due > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(due)}</span></div>
      </div>
      <PrintActions onPrint={() => window.print()} wa={waText ? waLink(supplier!.mobile, waText) : undefined} />
    </Modal>
  );
}

/* ---------------- DAY CASH REPORT ---------------- */
export function CashReportModal({ date, dc, inRows, outRows, settings, customerName, onClose }: {
  date: string;
  dc: DayCash;
  inRows: Payment[];
  outRows: { id: string; label: string; amount: number }[];
  settings: Settings;
  customerName: (id: string) => string;
  onClose: () => void;
}) {
  const diff = dc.closing ? dc.closing.actual - dc.closing.expected : 0;
  return (
    <Modal open onClose={onClose} wide printable title={`Day Cash Report — ${fmtDateFull(date)}`} sub={settings.shopName}>
      <DocHeader s={settings} title="DAILY CASH REPORT" meta={fmtDateFull(date)} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        <div className="rounded-[10px] bg-paper dark:bg-dcard2 px-3 py-2 border border-line dark:border-dline"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Opening Cash</p><p className="num font-bold text-[15px] mt-0.5">{inr(dc.opening)}</p></div>
        <div className="rounded-[10px] bg-ok-100 dark:bg-ok-500/10 px-3 py-2"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Cash In</p><p className="num font-bold text-[15px] text-ok-600 mt-0.5">+{inr(dc.cashIn)}</p></div>
        <div className="rounded-[10px] bg-bad-100 dark:bg-bad-500/10 px-3 py-2"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Cash Out</p><p className="num font-bold text-[15px] text-bad-600 mt-0.5">−{inr(dc.cashOut)}</p></div>
        <div className="rounded-[10px] bg-pine-100 dark:bg-pine-900/35 px-3 py-2"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Expected in Box</p><p className="num font-bold text-[15px] text-pine-700 dark:text-pine-200 mt-0.5">{inr(dc.expected)}</p></div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 mb-4">
        <div className="rounded-[10px] border border-line dark:border-dline overflow-hidden">
          <div className="px-3 py-2 bg-paper/70 dark:bg-dcard2 font-semibold text-[12.5px] border-b border-line dark:border-dline">Cash In ({inRows.length + (dc.manualCash > 0 ? 1 : 0)})</div>
          <div className="divide-y divide-line dark:divide-dline text-[12.5px]">
            {dc.manualCash > 0 && <div className="px-3 py-1.5 flex justify-between"><span>Counter Cash Sales</span><span className="num font-semibold text-ok-600">+{inr(dc.manualCash)}</span></div>}
            {inRows.map((p) => (
              <div key={p.id} className="px-3 py-1.5 flex justify-between"><span>{customerName(p.customerId)}</span><span className="num font-semibold text-ok-600">+{inr(p.amount)}</span></div>
            ))}
            {inRows.length === 0 && dc.manualCash <= 0 && <p className="px-3 py-3 text-mute text-xs">No cash receipts today.</p>}
          </div>
        </div>
        <div className="rounded-[10px] border border-line dark:border-dline overflow-hidden">
          <div className="px-3 py-2 bg-paper/70 dark:bg-dcard2 font-semibold text-[12.5px] border-b border-line dark:border-dline">Cash Out ({outRows.length})</div>
          <div className="divide-y divide-line dark:divide-dline text-[12.5px]">
            {outRows.map((r) => (
              <div key={r.id} className="px-3 py-1.5 flex justify-between gap-2"><span className="truncate">{r.label}</span><span className="num font-semibold text-bad-600 shrink-0">−{inr(r.amount)}</span></div>
            ))}
            {outRows.length === 0 && <p className="px-3 py-3 text-mute text-xs">No cash payouts today.</p>}
          </div>
        </div>
      </div>

      <div className="rounded-[10px] border border-line dark:border-dline px-3.5 py-2.5 text-[13px] space-y-1">
        <div className="flex justify-between"><span className="text-mute dark:text-dmute">Digital / UPI / Bank Today (including counter online ₹{dc.manualOnline})</span><span className="num font-semibold">{inr(dc.upiIn + dc.bankIn)}</span></div>
        {dc.closing ? (
          <>
            <div className="flex justify-between"><span className="text-mute dark:text-dmute">Cash Left in Box (Counted by {dc.closing.closedBy})</span><span className="num font-bold">{inr(dc.closing.actual)}</span></div>
            <div className="flex justify-between font-bold">
              <span>Register Status</span>
              <span className={diff === 0 ? "text-ok-600" : diff > 0 ? "text-info-600" : "text-bad-600"}>{diff === 0 ? "Tallied" : diff > 0 ? `Excess +${inr(diff)}` : `Short −${inr(Math.abs(diff))}`}</span>
            </div>
            {dc.closing.note && <div className="text-xs text-mute pt-1">Note: {dc.closing.note}</div>}
          </>
        ) : (
          <div className="flex justify-between text-warn-600 font-semibold"><span>Register Status</span><span>Closing Pending</span></div>
        )}
      </div>

      <PrintActions onPrint={() => window.print()} />
    </Modal>
  );
}

export { StatusBadge };
