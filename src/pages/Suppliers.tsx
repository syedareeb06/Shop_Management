import { useMemo, useState } from "react";
import { Plus, Pencil, Wallet, Download, ArrowDownLeft, Milk, Trash2, Printer } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, Modal, Field, TableWrap, Avatar, Confirm } from "../components/ui";
import { SupplierSlipModal } from "../components/docmodals";
import { inr, qty, fmtDateFull, todayISO, METHOD_LABEL } from "../lib/format";
import { supplierBalance, round2 } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import { useT } from "../lib/i18n";
import type { Supplier, PayMethod } from "../lib/types";

function SupplierForm({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: Supplier }) {
  const saveSupplier = useApp((s) => s.saveSupplier);
  const [f, setF] = useState({
    name: editing?.name ?? "", mobile: editing?.mobile ?? "", address: editing?.address ?? "",
    products: editing?.products ?? "", openingBalance: editing?.openingBalance ?? 0, notes: editing?.notes ?? "", active: editing?.active ?? true,
  });
  const [confirmDeact, setConfirmDeact] = useState(false);
  const doSave = () => { if (saveSupplier(f, editing?.id)) onClose(); };
  return (
    <>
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
        <Btn onClick={() => {
          if (!f.name.trim()) { useApp.getState().toast("Enter supplier name", "bad"); return; }
          if (editing && editing.active && !f.active) { setConfirmDeact(true); return; }
          doSave();
        }}>{editing ? "Save" : "Add supplier"}</Btn>
      </div>
    </Modal>
    <Confirm
      open={confirmDeact}
      onClose={() => setConfirmDeact(false)}
      danger
      yesLabel="Yes, deactivate supplier"
      title={`Deactivate ${editing?.name}?`}
      sub="Are you sure you are doing this right? Existing supplier bills and payments remain preserved."
      onYes={doSave}
    />
    </>
  );
}

function SupPurchaseModal({ supplierId, initialMode = "item", onClose }: { supplierId: string; initialMode?: "milk" | "item"; onClose: () => void }) {
  const addSupplierPurchase = useApp((s) => s.addSupplierPurchase);
  const { t } = useT();
  const [kind, setKind] = useState<"milk" | "item">(initialMode);
  const [date, setDate] = useState(todayISO());
  const [shift, setShift] = useState<"morning" | "evening">("morning");
  const [description, setDescription] = useState("");
  const [qtyVal, setQtyVal] = useState(0);
  const [unit, setUnit] = useState(initialMode === "milk" ? "L" : "kg");
  const [rate, setRate] = useState(0);
  const [fat, setFat] = useState(0);
  const [snf, setSnf] = useState(0);
  const [amount, setAmount] = useState(0);
  const [amountManual, setAmountManual] = useState(false);

  const switchKind = (next: "milk" | "item") => {
    setKind(next);
    setUnit(next === "milk" ? "L" : "kg");
    setAmountManual(false);
    setAmount(rate > 0 && qtyVal > 0 ? round2(qtyVal * rate) : 0);
  };

  const updateCalc = (nextQty: number, nextRate: number) => {
    setQtyVal(nextQty);
    setRate(nextRate);
    if (!amountManual) setAmount(nextQty > 0 && nextRate > 0 ? round2(nextQty * nextRate) : 0);
  };

  const save = () => {
    if (kind === "milk") {
      if (!(qtyVal > 0)) { useApp.getState().toast("Enter milk litres received", "bad"); return; }
      const qParts = [fat > 0 ? `Fat ${fat}%` : "", snf > 0 ? `SNF ${snf}%` : ""].filter(Boolean).join(" · ");
      const desc = `Milk (${shift}) — ${qty(qtyVal)} L${qParts ? ` (${qParts})` : ""}${rate > 0 ? ` @ ₹${rate}/L` : " (no daily money — settle later)"}`;
      if (addSupplierPurchase({
        supplierId, date, description: desc, amount, kind: "milk", qty: qtyVal, unit: "L", rate,
        fat: fat > 0 ? fat : undefined, snf: snf > 0 ? snf : undefined,
      })) onClose();
    } else {
      const baseDesc = description.trim() || "Supplier item purchase";
      const desc = qtyVal > 0 ? `${baseDesc} — ${qty(qtyVal)} ${unit}${rate > 0 ? ` @ ₹${rate}/${unit}` : ""}` : baseDesc;
      if (addSupplierPurchase({ supplierId, date, description: desc, amount, kind: "item", qty: qtyVal > 0 ? qtyVal : undefined, unit: qtyVal > 0 ? unit : undefined, rate: rate > 0 ? rate : undefined })) onClose();
    }
  };

  return (
    <Modal open onClose={onClose} title={kind === "milk" ? "Add daily milk from supplier" : "Record supplier purchase"} sub={kind === "milk" ? "Log daily milk litres, Fat % & SNF % — money is optional if settled monthly" : "Enter item quantity, rate, or total purchase money"}>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <button type="button" onClick={() => switchKind("milk")} className={`px-3 py-2 rounded-[10px] text-[13px] font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${kind === "milk" ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline hover:border-pine-400"}`}>
          <Milk size={14} /> {t("Daily Milk (L)")}
        </button>
        <button type="button" onClick={() => switchKind("item")} className={`px-3 py-2 rounded-[10px] text-[13px] font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${kind === "item" ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline hover:border-pine-400"}`}>
          <ArrowDownLeft size={14} /> {t("Other Purchase")}
        </button>
      </div>

      <div className="space-y-3.5">
        {kind === "milk" ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><input type="date" className="inp" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label="Shift">
                <select className="inp" value={shift} onChange={(e) => setShift(e.target.value as "morning" | "evening")}>
                  <option value="morning">Morning</option>
                  <option value="evening">Evening</option>
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label={t("Milk (Litres)")}><input type="number" step="0.5" min="0" className="inp" value={qtyVal} onChange={(e) => updateCalc(+e.target.value || 0, rate)} autoFocus /></Field>
              <Field label="Rate ₹/L (optional)" hint="0 if billed later"><input type="number" step="0.5" min="0" className="inp" value={rate} onChange={(e) => updateCalc(qtyVal, +e.target.value || 0)} /></Field>
              <Field label="Money ₹ (optional)"><input type="number" step="0.01" min="0" className="inp" value={amount} onChange={(e) => { setAmountManual(true); setAmount(+e.target.value || 0); }} /></Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-line/70 dark:border-dline/70">
              <Field label={t("Fat % (optional)")}><input type="number" step="0.1" min="0" max="15" className="inp" placeholder="e.g. 6.2" value={fat || ""} onChange={(e) => setFat(+e.target.value || 0)} /></Field>
              <Field label={t("SNF % (optional)")}><input type="number" step="0.1" min="0" max="15" className="inp" placeholder="e.g. 8.5" value={snf || ""} onChange={(e) => setSnf(+e.target.value || 0)} /></Field>
            </div>
          </>
        ) : (
          <>
            <Field label="Item / Description"><input className="inp" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Almonds, Sugar, Packing Bags" autoFocus /></Field>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="Qty (optional)"><input type="number" step="0.25" min="0" className="inp" value={qtyVal} onChange={(e) => updateCalc(+e.target.value || 0, rate)} /></Field>
              <Field label="Unit">
                <select className="inp" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  <option value="kg">kg</option><option value="L">L</option><option value="pc">pc</option><option value="pack">pack</option><option value="box">box</option>
                </select>
              </Field>
              <Field label="Rate ₹ (optional)"><input type="number" step="0.01" min="0" className="inp" value={rate} onChange={(e) => updateCalc(qtyVal, +e.target.value || 0)} /></Field>
              <Field label="Total Money (₹)"><input type="number" step="0.01" min="0" className="inp" value={amount} onChange={(e) => { setAmountManual(true); setAmount(+e.target.value || 0); }} /></Field>
            </div>
            <Field label="Date"><input type="date" className="inp" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          </>
        )}
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={save}>{kind === "milk" ? "Save milk entry" : "Save purchase"}</Btn>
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
  const { deleteSupplierPurchase, deleteSupplierPayment } = useApp();
  const { t } = useT();
  const [selected, setSelected] = useState(db.suppliers[0]?.id ?? "");
  const [form, setForm] = useState<{ open: boolean; editing?: Supplier }>({ open: false });
  const [modal, setModal] = useState<null | "milk" | "buy" | "pay">(null);
  const [slipOpen, setSlipOpen] = useState(false);
  const [delEntry, setDelEntry] = useState<{ kind: "purchase" | "payment"; id: string; label: string } | null>(null);
  const sup = db.suppliers.find((s) => s.id === selected);
  const totalDue = db.suppliers.reduce((s, x) => s + Math.max(0, supplierBalance(db, x.id)), 0);

  const ledger = useMemo(() => {
    if (!sup) return [];
    const rows: { id?: string; entryKind?: "purchase" | "payment"; date: string; desc: string; debit: number; credit: number }[] = [];
    if (sup.openingBalance) rows.push({ date: sup.code, desc: "Opening balance", debit: sup.openingBalance, credit: 0 });
    for (const p of db.supplierPurchases.filter((x) => x.supplierId === sup.id)) rows.push({ id: p.id, entryKind: "purchase", date: p.date, desc: p.description, debit: p.amount, credit: 0 });
    for (const p of db.supplierPayments.filter((x) => x.supplierId === sup.id)) rows.push({ id: p.id, entryKind: "payment", date: p.date, desc: `Payment (${METHOD_LABEL[p.method]}${p.ref ? " · " + p.ref : ""})`, debit: 0, credit: p.amount });
    let bal = 0;
    return rows.sort((a, b) => a.date.localeCompare(b.date)).map((r) => { bal += r.debit - r.credit; return { ...r, balance: bal }; });
  }, [db, sup]);

  const supMilkLitres = sup
    ? round2(db.supplierPurchases.filter((x) => x.supplierId === sup.id && x.kind === "milk").reduce((s, x) => s + (x.qty ?? 0), 0))
    : 0;

  return (
    <div>
      <PageHead title={t("Suppliers")} sub={`${db.suppliers.length} suppliers · total payable ${inr(totalDue)}`}>
        <Btn variant="outline" onClick={() => exportXLSX("suppliers", [{ name: "Suppliers", rows: db.suppliers.map((s) => ({ Name: s.name, Mobile: s.mobile, Products: s.products, "Pending (₹)": supplierBalance(db, s.id) })) }])}><Download size={14} /> {t("Excel")}</Btn>
        <Btn onClick={() => setForm({ open: true })}><Plus size={15} /> {t("Add supplier")}</Btn>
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
              <Btn size="sm" variant="outline" onClick={() => setSlipOpen(true)}><Printer size={13} /> {t("Print Slip")}</Btn>
              <Btn size="sm" variant="cream" onClick={() => setModal("milk")}><Milk size={13} /> {t("Milk (L)")}</Btn>
              <Btn size="sm" variant="soft" onClick={() => setModal("buy")}><ArrowDownLeft size={13} /> {t("Purchase")}</Btn>
              <Btn size="sm" onClick={() => setModal("pay")}><Wallet size={13} /> {t("Pay")}</Btn>
            </div>
            <div className="mx-4 sm:mx-5 mb-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-[10px] bg-info-100 dark:bg-info-500/10 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Daily milk</p><p className="num font-bold text-[15px] text-info-600">{qty(supMilkLitres)} L</p></div>
              <div className="rounded-[10px] bg-pine-50 dark:bg-pine-900/25 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Purchased</p><p className="num font-bold text-[15px]">{inr(db.supplierPurchases.filter((x) => x.supplierId === sup.id).reduce((s, x) => s + x.amount, 0) + sup.openingBalance)}</p></div>
              <div className="rounded-[10px] bg-ok-100 dark:bg-ok-500/10 px-3 py-2 text-center"><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Paid</p><p className="num font-bold text-[15px] text-ok-600">{inr(db.supplierPayments.filter((x) => x.supplierId === sup.id).reduce((s, x) => s + x.amount, 0))}</p></div>
              <div className={`rounded-[10px] px-3 py-2 text-center ${supplierBalance(db, sup.id) > 0 ? "bg-bad-100 dark:bg-bad-500/10" : "bg-ok-100 dark:bg-ok-500/10"}`}><p className="text-[10px] uppercase tracking-widest text-mute font-bold">Pending</p><p className="num font-bold text-[15px]">{inr(supplierBalance(db, sup.id))}</p></div>
            </div>
            <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="380px">
              <table className="tbl">
                <thead><tr><th>Date</th><th>Particulars</th><th className="text-right">Billed</th><th className="text-right">Paid</th><th className="text-right">Balance</th><th /></tr></thead>
                <tbody>
                  {ledger.map((r, i) => (
                    <tr key={i}>
                      <td className="num text-xs whitespace-nowrap">{r.date.includes("-") ? fmtDateFull(r.date) : r.date}</td>
                      <td>{r.desc}</td>
                      <td className="num text-right">{r.debit ? inr(r.debit) : "—"}</td>
                      <td className="num text-right text-ok-600">{r.credit ? inr(r.credit) : ""}</td>
                      <td className={`num text-right font-bold ${r.balance > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(r.balance)}</td>
                      <td className="text-right">
                        {r.id && r.entryKind && (
                          <button type="button" aria-label={`Delete supplier entry ${r.desc}`} title="Delete entry" onClick={() => setDelEntry({ kind: r.entryKind!, id: r.id!, label: r.desc })} className="p-2 rounded-lg text-bad-500 hover:bg-bad-100 dark:hover:bg-bad-500/15 cursor-pointer">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </Card>
        )}
      </div>

      {form.open && <SupplierForm open onClose={() => setForm({ open: false })} editing={form.editing} />}
      {(modal === "buy" || modal === "milk") && sup && <SupPurchaseModal supplierId={sup.id} initialMode={modal === "milk" ? "milk" : "item"} onClose={() => setModal(null)} />}
      {modal === "pay" && sup && <SupPayModal supplierId={sup.id} onClose={() => setModal(null)} />}
      <Confirm
        open={!!delEntry}
        onClose={() => setDelEntry(null)}
        danger
        yesLabel="Yes, delete entry"
        title="Delete this supplier entry?"
        sub={delEntry ? `Are you sure you want to delete "${delEntry.label}"? The supplier balance will update.` : ""}
        onYes={() => {
          if (!delEntry) return;
          if (delEntry.kind === "purchase") deleteSupplierPurchase(delEntry.id);
          else deleteSupplierPayment(delEntry.id);
        }}
      />
      {slipOpen && sup && (
        <SupplierSlipModal
          supplier={sup}
          settings={db.settings}
          rows={ledger}
          totalMilkL={supMilkLitres}
          totalBilled={round2(db.supplierPurchases.filter((x) => x.supplierId === sup.id).reduce((s, x) => s + x.amount, 0) + sup.openingBalance)}
          totalPaid={round2(db.supplierPayments.filter((x) => x.supplierId === sup.id).reduce((s, x) => s + x.amount, 0))}
          pending={supplierBalance(db, sup.id)}
          onClose={() => setSlipOpen(false)}
        />
      )}
    </div>
  );
}
