import { useMemo, useState } from "react";
import { Download, Trash2, Plus, Printer } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { Btn, Card, CardHead, Badge, MonthNav, Field, TableWrap, Confirm } from "../components/ui";
import { MilkReceiptSlipModal } from "../components/docmodals";
import { inr, qty, fmtDateFull, METHOD_LABEL } from "../lib/format";
import { monthNow, todayISO, monthLabel, round2 } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import type { MilkReceipt, PayMethod } from "../lib/types";

const blank = (supplierId: string, rate: number) => ({
  date: todayISO(), shift: "morning" as "morning" | "evening", supplierId,
  qty: 0, fat: 0, snf: 0, water: 0, lrf: 0, rate, amount: 0, paid: 0, method: "cash" as PayMethod, note: "",
});

/** Milk received from suppliers each day: litres, quality readings (fat / SNF / water / LR) and the money paid. */
export function MilkReceiptsTab() {
  const db = useDb();
  const { addMilkReceipt, deleteMilkReceipt } = useApp();
  const suppliers = db.suppliers.filter((s) => s.active);
  const lastRate = (id: string) => [...db.milkReceipts].filter((r) => r.supplierId === id).sort((a, b) => b.date.localeCompare(a.date))[0]?.rate ?? db.settings.milkCostPerL;

  const [f, setF] = useState(() => blank(suppliers[0]?.id ?? "", suppliers[0] ? lastRate(suppliers[0].id) : db.settings.milkCostPerL));
  const [amountEdited, setAmountEdited] = useState(false);
  const [month, setMonth] = useState(monthNow());
  const [filter, setFilter] = useState("");
  const [del, setDel] = useState<MilkReceipt | null>(null);
  const [slip, setSlip] = useState<MilkReceipt | null>(null);

  const set = (patch: Partial<typeof f>) => setF((cur) => {
    const next = { ...cur, ...patch };
    if (!amountEdited && ("qty" in patch || "rate" in patch)) next.amount = round2(next.qty * next.rate);
    return next;
  });
  const payAll = () => set({ paid: f.amount });

  const save = () => {
    if (addMilkReceipt(f)) {
      setAmountEdited(false);
      setF((cur) => ({ ...blank(cur.supplierId, cur.rate), date: cur.date, shift: cur.shift }));   // keep date/shift/supplier for the next lot
    }
  };

  const rows = useMemo(
    () => db.milkReceipts
      .filter((r) => r.date.startsWith(month) && (!filter || r.supplierId === filter))
      .sort((a, b) => b.date.localeCompare(a.date) || (a.shift === "morning" ? -1 : 1)),
    [db.milkReceipts, month, filter]);

  const tot = rows.reduce((a, r) => ({ l: a.l + r.qty, amt: a.amt + r.amount, paid: a.paid + r.paid, fat: a.fat + r.fat * r.qty, snf: a.snf + r.snf * r.qty }), { l: 0, amt: 0, paid: 0, fat: 0, snf: 0 });
  const name = (id: string) => db.suppliers.find((s) => s.id === id)?.name ?? "—";
  const num = (key: keyof typeof f) => ({ type: "number" as const, step: "0.1", className: "inp", value: f[key] as number, onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: +e.target.value || 0 } as any) });

  return (
    <div className="space-y-4">
      <Card>
        <CardHead title="Receive milk from supplier" sub="Enter each lot with its quality readings and the money paid. Cash paid is deducted in the Cash Book." />
        <div className="px-4 pb-4">
          {suppliers.length === 0 ? (
            <p className="text-sm text-mute">Add a supplier first (Suppliers page), then come back to record milk received.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Field label="Date"><input type="date" className="inp" value={f.date} max={todayISO()} onChange={(e) => e.target.value && set({ date: e.target.value })} /></Field>
                <Field label="Shift">
                  <select className="inp" value={f.shift} onChange={(e) => set({ shift: e.target.value as "morning" | "evening" })}>
                    <option value="morning">Morning</option><option value="evening">Evening</option>
                  </select>
                </Field>
                <Field label="Supplier" className="col-span-2">
                  <select className="inp" value={f.supplierId} onChange={(e) => set({ supplierId: e.target.value, rate: lastRate(e.target.value) })}>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Milk received (L)"><input {...num("qty")} autoFocus /></Field>
                <Field label="Fat %"><input {...num("fat")} /></Field>
                <Field label="SNF %"><input {...num("snf")} /></Field>
                <Field label="Water %"><input {...num("water")} /></Field>
                <Field label="LRF / LR (lactometer)"><input {...num("lrf")} /></Field>
                <Field label="Rate (₹/L)"><input {...num("rate")} /></Field>
                <Field label="Milk amount (₹)" hint={amountEdited ? "typed by hand" : "= litres × rate"}>
                  <input type="number" step="0.01" className="inp" value={f.amount} onChange={(e) => { setAmountEdited(true); setF({ ...f, amount: +e.target.value || 0 }); }} />
                </Field>
                <Field label="Money paid (₹)">
                  <div className="flex gap-1.5">
                    <input type="number" step="0.01" className="inp" value={f.paid} onChange={(e) => setF({ ...f, paid: +e.target.value || 0 })} />
                    <Btn size="sm" variant="outline" onClick={payAll} title="Pay the full amount">Full</Btn>
                  </div>
                </Field>
                <Field label="Paid by">
                  <select className="inp" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PayMethod })}>
                    {(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
                  </select>
                </Field>
                <Field label="Note" className="col-span-2 md:col-span-3"><input className="inp" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="optional" /></Field>
                <div className="flex items-end"><Btn className="w-full justify-center" onClick={save}><Plus size={14} /> Save receipt</Btn></div>
              </div>
              <p className="text-[11.5px] text-mute dark:text-dmute mt-2.5 num">
                Due on this lot: {inr(Math.max(0, f.amount - f.paid))}
              </p>
            </>
          )}
        </div>
      </Card>

      <Card>
        <CardHead
          title={`Milk received — ${monthLabel(month)}`}
          sub="Fat and SNF averages are weighted by litres"
          right={
            <div className="flex flex-wrap items-center gap-2">
              <select className="inp !w-auto !py-1.5" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">All suppliers</option>
                {db.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <MonthNav month={month} onChange={setMonth} />
              <Btn size="sm" variant="outline" onClick={() => exportXLSX(`milk-received-${month}`, [{
                name: monthLabel(month),
                rows: rows.map((r) => ({ Date: r.date, Shift: r.shift, Supplier: name(r.supplierId), "Litres": r.qty, "Fat %": r.fat, "SNF %": r.snf, "Water %": r.water, "LR": r.lrf, "Rate (₹/L)": r.rate, "Amount (₹)": r.amount, "Paid (₹)": r.paid, "Paid by": METHOD_LABEL[r.method], "Due (₹)": round2(r.amount - r.paid), Note: r.note })),
              }])}><Download size={13} /> Excel</Btn>
            </div>
          }
        />
        <div className="px-4 pb-3 flex flex-wrap gap-2">
          <Badge tone="info">{qty(tot.l)} L received</Badge>
          <Badge tone="neutral">avg fat {tot.l ? (tot.fat / tot.l).toFixed(2) : "—"}%</Badge>
          <Badge tone="neutral">avg SNF {tot.l ? (tot.snf / tot.l).toFixed(2) : "—"}%</Badge>
          <Badge tone="cream">{inr(tot.amt)} milk value</Badge>
          <Badge tone="ok">{inr(tot.paid)} paid</Badge>
          <Badge tone={tot.amt - tot.paid > 0 ? "bad" : "ok"}>{inr(round2(tot.amt - tot.paid))} due</Badge>
        </div>
        <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="440px">
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th><th>Shift</th><th>Supplier</th>
                  <th className="text-right">Litres</th><th className="text-right">Fat %</th><th className="text-right">SNF %</th><th className="text-right">Water %</th><th className="text-right">LRF</th>
                <th className="text-right">Rate</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th className="text-right">Due</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="num text-xs whitespace-nowrap font-semibold">{fmtDateFull(r.date)}</td>
                  <td className="text-xs capitalize">{r.shift}</td>
                  <td className="font-medium whitespace-nowrap">{name(r.supplierId)}</td>
                  <td className="num text-right font-semibold">{qty(r.qty)}</td>
                  <td className="num text-right">{r.fat || "—"}</td>
                  <td className="num text-right">{r.snf || "—"}</td>
                  <td className={`num text-right ${r.water > 0 ? "text-bad-600 font-semibold" : ""}`}>{r.water || "—"}</td>
                  <td className="num text-right">{r.lrf || "—"}</td>
                  <td className="num text-right">₹{r.rate}</td>
                  <td className="num text-right font-semibold">{inr(r.amount)}</td>
                  <td className="num text-right text-ok-600">{inr(r.paid)} <span className="text-[10px] text-mute">{r.paid ? METHOD_LABEL[r.method] : ""}</span></td>
                  <td className={`num text-right font-semibold ${r.amount - r.paid > 0 ? "text-bad-600" : "text-mute"}`}>{inr(round2(r.amount - r.paid))}</td>
                  <td className="whitespace-nowrap text-right">
                    <button type="button" aria-label={`Print milk receipt slip for ${name(r.supplierId)}`} className="p-2 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/35 mr-1 cursor-pointer" onClick={() => setSlip(r)} title="Print / PDF Slip"><Printer size={14} /></button>
                    <button type="button" aria-label={`Delete milk receipt for ${name(r.supplierId)}`} className="p-2 rounded-lg text-bad-500 hover:bg-bad-100 dark:hover:bg-bad-500/15 cursor-pointer" onClick={() => setDel(r)} title="Delete"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={13}><div className="py-10 text-center text-sm text-mute">No milk received in {monthLabel(month)} yet.</div></td></tr>}
            </tbody>
          </table>
        </TableWrap>
      </Card>

      <Confirm open={!!del} onClose={() => setDel(null)} danger yesLabel="Delete receipt"
        title="Delete this milk receipt?" sub={del ? `${name(del.supplierId)} — ${del.qty} L on ${fmtDateFull(del.date)}. The supplier balance and cash book will update.` : ""}
        onYes={() => del && deleteMilkReceipt(del.id)} />
      {slip && (
        <MilkReceiptSlipModal
          receipt={slip}
          supplier={db.suppliers.find((s) => s.id === slip.supplierId)}
          settings={db.settings}
          onClose={() => setSlip(null)}
        />
      )}
    </div>
  );
}
