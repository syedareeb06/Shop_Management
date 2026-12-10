import { useMemo, useState } from "react";
import { Plus, Pencil, Truck, Wallet, Download, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, Badge, Modal, Field, TableWrap, Avatar } from "../components/ui";
import { inr, fmtDateFull, todayISO, METHOD_LABEL } from "../lib/format";
import { supplierBalance } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import type { Supplier, PayMethod } from "../lib/types";

function SupplierForm({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: Supplier }) {
  const saveSupplier = useApp((s) => s.saveSupplier);
  const [f, setF] = useState({
    name: editing?.name ?? "", mobile: editing?.mobile ?? "", address: editing?.address ?? "",
    products: editing?.products ?? "", openingBalance: editing?.openingBalance ?? 0, notes: editing?.notes ?? "", active: editing?.active ?? true,
  });
  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit ${editing.name}` : "Add supplier"}>
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Supplier name" className="sm:col-span-2"><input className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <Field label="Mobile"><input className="inp" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })} /></Field>
        <Field label="Products supplied"><input className="inp" value={f.products} onChange={(e) => setF({ ...f, products: e.target.value })} placeholder="Milk, curd…" /></Field>
        <Field label="Address" className="sm:col-span-2"><input className="inp" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="Opening balance (₹)"><input type="number" className="inp" value={f.openingBalance} onChange={(e) => setF({ ...f, openingBalance: +e.target.value || 0 })} /></Field>
        <Field label="Notes"><input className="inp" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {editing && (
          <label className="sm:col-span-2 flex items-center gap-2 text-[13px] font-medium cursor-pointer">
            <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="accent-pine-600 w-4 h-4 rounded" />
            Active supplier
          </label>
        )}
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (!f.name.trim()) { useApp.getState().toast("Enter supplier name", "bad"); return; } if (saveSupplier(f, editing?.id)) onClose(); }}>{editing ? "Save" : "Add supplier"}</Btn>
      </div>
    </Modal>
  );
}

function SupPurchaseModal({ supplierId, onClose }: { supplierId: string; onClose: () => void }) {
  const addSupplierPurchase = useApp((s) => s.addSupplierPurchase);
  const [f, setF] = useState({ date: todayISO(), description: "", amount: 0 });
  return (
    <Modal open onClose={onClose} title="Record supplier purchase" sub="Increases what you owe this supplier">
      <div className="space-y-3.5">
        <Field label="Description"><input className="inp" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Almonds 10 kg, Cashews 5 kg" autoFocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₹)"><input type="number" className="inp" value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value || 0 })} /></Field>
          <Field label="Date"><input type="date" className="inp" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (addSupplierPurchase({ supplierId, ...f })) onClose(); }}>Save purchase</Btn>
      </div>
    </Modal>
  );
}

function SupPayModal({ supplierId, onClose }: { supplierId: string; onClose: () => void }) {
  const addSupplierPayment = useApp((s) => s.addSupplierPayment);
  const [f, setF] = useState({ date: todayISO(), amount: 0, method: "cash" as PayMethod, ref: "" });
  return (
    <Modal open onClose={onClose} title="Record payment to supplier" sub="Reduces the supplier's pending balance">
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Amount (₹)"><input type="number" className="inp" value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value || 0 })} autoFocus /></Field>
        <Field label="Date"><input type="date" className="inp" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Method">
          <select className="inp" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PayMethod })}>
            <option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank transfer</option>
          </select>
        </Field>
        <Field label="Reference"><input className="inp" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (addSupplierPayment({ supplierId, ...f })) onClose(); }}>Save payment</Btn>
      </div>
    </Modal>
  );
}

export default function Suppliers() {
  const db = useDb();
  const [selected, setSelected] = useState(db.suppliers[0]?.id ?? "");
  const [form, setForm] = useState<{ open: boolean; editing?: Supplier }>({ open: false });
  const [modal, setModal] = useState<null | "buy" | "pay">(null);
  const sup = db.suppliers.find((s) => s.id === selected);
  const totalDue = db.suppliers.reduce((s, x) => s + Math.max(0, supplierBalance(db, x.id)), 0);

  const ledger = useMemo(() => {
    if (!sup) return [];
    const rows: { date: string; desc: string; debit: number; credit: number }[] = [];
    if (sup.openingBalance) rows.push({ date: sup.code, desc: "Opening balance", debit: sup.openingBalance, credit: 0 });
    for (const p of db.supplierPurchases.filter((x) => x.supplierId === sup.id)) rows.push({ date: p.date, desc: p.description, debit: p.amount, credit: 0 });
    for (const p of db.supplierPayments.filter((x) => x.supplierId === sup.id)) rows.push({ date: p.date, desc: `Payment (${METHOD_LABEL[p.method]}${p.ref ? " · " + p.ref : ""})`, debit: 0, credit: p.amount });
    let bal = 0;
    return rows.sort((a, b) => a.date.localeCompare(b.date)).map((r) => { bal += r.debit - r.credit; return { ...r, balance: bal }; });
  }, [db, sup]);

  return (
    <div>
      <PageHead title="Suppliers" sub={`${db.suppliers.length} suppliers · total payable ${inr(totalDue)}`}>
        <Btn variant="outline" onClick={() => exportXLSX("suppliers", [{ name: "Suppliers", rows: db.suppliers.map((s) => ({ Name: s.name, Mobile: s.mobile, Products: s.products, "Pending (₹)": supplierBalance(db, s.id) })) }])}><Download size={14} /> Excel</Btn>
        <Btn onClick={() => setForm({ open: true })}><Plus size={15} /> Add supplier</Btn>
      </PageHead>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="space-y-2.5">
          {db.suppliers.map((s) => {
            const due = supplierBalance(db, s.id);
            return (
              <button key={s.id} onClick={() => setSelected(s.id)}
                className={`w-full card card-hover p-4 text-left flex items-center gap-3 ${selected === s.id ? "!border-pine-500 ring-2 ring-pine-500/20" : ""}`}>
                <Avatar name={s.name} size={38} tone="cream" />
                <div className="min-w-0 flex-1">
                  <p className="font-display font-semibold text-[14px] truncate">{s.name}</p>
                  <p className="text-[11.5px] text-mute dark:text-dmute truncate">{s.products}</p>
                </div>
                <div className="text-right">
                  <p className={`num font-bold ${due > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(due)}</p>
                  <p className="text-[10px] uppercase tracking-wider text-mute">{due > 0 ? "to pay" : "settled"}</p>
                </div>
              </button>
            );
          })}
        </div>

        {sup && (
          <Card className="lg:col-span-2">
            <div className="px-4 sm:px-5 pt-4 pb-3 flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="font-display font-semibold text-[16px]">{sup.name} <span className="text-mute text-xs num">{sup.code}</span></h3>
                <p className="text-[12px] text-mute dark:text-dmute">{sup.mobile} · {sup.address} {sup.notes && `· ${sup.notes}`}</p>
              </div>
              <Btn size="sm" variant="outline" onClick={() => setForm({ open: true, editing: sup })}><Pencil size={12} /> Edit</Btn>
              <Btn size="sm" variant="soft" onClick={() => setModal("buy")}><ArrowDownLeft size={13} /> Purchase</Btn>
              <Btn size="sm" onClick={() => setModal("pay")}><Wallet size={13} /> Pay</Btn>
            </div>
            <div className="mx-4 sm:mx-5 mb-3 grid grid-cols-3 gap-2">
              <div className="rounded-[10px] bg-pine-50 dark:bg-pine-900/25 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Purchased</p><p className="num font-bold text-[15px]">{inr(db.supplierPurchases.filter((x) => x.supplierId === sup.id).reduce((s, x) => s + x.amount, 0) + sup.openingBalance)}</p></div>
              <div className="rounded-[10px] bg-ok-100 dark:bg-ok-500/10 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Paid</p><p className="num font-bold text-[15px] text-ok-600">{inr(db.supplierPayments.filter((x) => x.supplierId === sup.id).reduce((s, x) => s + x.amount, 0))}</p></div>
              <div className={`rounded-[10px] px-3 py-2 text-center ${supplierBalance(db, sup.id) > 0 ? "bg-bad-100 dark:bg-bad-500/10" : "bg-ok-100 dark:bg-ok-500/10"}`}><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Pending</p><p className="num font-bold text-[15px]">{inr(supplierBalance(db, sup.id))}</p></div>
            </div>
            <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="380px">
              <table className="tbl">
                <thead><tr><th>Date</th><th>Particulars</th><th className="text-right">Billed</th><th className="text-right">Paid</th><th className="text-right">Balance</th></tr></thead>
                <tbody>
                  {ledger.map((r, i) => (
                    <tr key={i}>
                      <td className="num text-xs whitespace-nowrap">{r.date.includes("-") ? fmtDateFull(r.date) : r.date}</td>
                      <td>{r.desc}</td>
                      <td className="num text-right">{r.debit ? inr(r.debit) : ""}</td>
                      <td className="num text-right text-ok-600">{r.credit ? inr(r.credit) : ""}</td>
                      <td className={`num text-right font-bold ${r.balance > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </Card>
        )}
      </div>

      {form.open && <SupplierForm open onClose={() => setForm({ open: false })} editing={form.editing} />}
      {modal === "buy" && sup && <SupPurchaseModal supplierId={sup.id} onClose={() => setModal(null)} />}
      {modal === "pay" && sup && <SupPayModal supplierId={sup.id} onClose={() => setModal(null)} />}
    </div>
  );
}
