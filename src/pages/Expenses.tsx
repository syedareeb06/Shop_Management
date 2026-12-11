import { useMemo, useState } from "react";
import { Plus, Flame, Download, Trash2 } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, Modal, Field, TableWrap, MonthNav, Pagination, Confirm } from "../components/ui";
import { CategoryBars } from "../components/charts";
import { inr, fmtDateFull, todayISO, METHOD_LABEL } from "../lib/format";
import { monthNow, monthLabel } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import type { Expense, PayMethod } from "../lib/types";

const CATS = ["Rent", "Electricity", "Water", "Transport", "Packaging", "Repairs", "Internet", "Phone", "Miscellaneous", "Other"];

export default function Expenses() {
  const db = useDb();
  const { addExpense, deleteExpense } = useApp();
  const [month, setMonth] = useState(monthNow());
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState(false);
  const [delExp, setDelExp] = useState<Expense | null>(null);
  const [page, setPage] = useState(1);
  const [f, setF] = useState({ date: todayISO(), category: "Rent", description: "", amount: 0, method: "cash" as PayMethod, note: "" });
  const per = 10;

  const rows = useMemo(() =>
    db.expenses
      .filter((e) => e.date.startsWith(month))
      .filter((e) => cat === "all" || e.category === cat)
      .sort((a, b) => b.date.localeCompare(a.date)),
    [db, month, cat]);
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const byCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of db.expenses) if (e.date.startsWith(month)) map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
  }, [db, month]);

  return (
    <div>
      <PageHead title="Shop Expenses" sub="Rent, electricity, transport, packaging — every paisa tracked">
        <Btn variant="outline" onClick={() => exportXLSX(`expenses-${month}`, [{ name: monthLabel(month), rows: rows.map((e) => ({ Date: e.date, Category: e.category, Description: e.description, Amount: e.amount, Method: e.method, Note: e.note })) }])}><Download size={14} /> Excel</Btn>
        <Btn onClick={() => setOpen(true)}><Plus size={15} /> Add expense</Btn>
      </PageHead>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <MonthNav month={month} onChange={(m) => { setMonth(m); setPage(1); }} />
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setCat("all")} className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${cat === "all" ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline hover:border-pine-400"}`}>All</button>
              {CATS.filter((c) => db.expenses.some((e) => e.category === c && e.date.startsWith(month))).map((c) => (
                <button key={c} onClick={() => setCat(c)} className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${cat === c ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline hover:border-pine-400"}`}>{c}</button>
              ))}
            </div>
          </div>
          <Card>
            <CardHead title={monthLabel(month)} sub={`${rows.length} expenses · total ${inr(total)}`} right={<Badge tone="bad"><Flame size={11} /> {inr(total)}</Badge>} />
            <TableWrap className="!border-0 !shadow-none !rounded-none">
              <table className="tbl">
                <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Method</th><th className="text-right">Amount</th><th /></tr></thead>
                <tbody>
                  {rows.slice((page - 1) * per, page * per).map((e) => (
                    <tr key={e.id}>
                      <td className="num text-xs whitespace-nowrap">{fmtDateFull(e.date)}</td>
                      <td><Badge tone="cream">{e.category}</Badge></td>
                      <td className="font-medium">{e.description || e.category}{e.note && <span className="text-mute text-[11.5px]"> · {e.note}</span>}</td>
                      <td className="text-[12px] text-mute">{METHOD_LABEL[e.method]}</td>
                      <td className="num text-right font-bold text-bad-600 dark:text-red-300">{inr(e.amount)}</td>
                      <td className="text-right">
                        <button type="button" aria-label={`Delete expense ${e.description || e.category}`} title="Delete expense" onClick={() => setDelExp(e)} className="p-2 rounded-lg text-bad-500 hover:bg-bad-100 dark:hover:bg-bad-500/15 cursor-pointer">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={6}><div className="py-12 text-center text-sm text-mute">No expenses recorded for this period.</div></td></tr>}
                </tbody>
              </table>
            </TableWrap>
            <div className="px-4 pb-2"><Pagination page={page} setPage={setPage} total={rows.length} per={per} /></div>
          </Card>
        </div>
        <Card className="h-fit">
          <CardHead title="Category-wise split" sub={monthLabel(month)} />
          <div className="px-3 pb-4">
            {byCat.length ? <CategoryBars data={byCat} /> : <p className="text-xs text-mute px-2 py-6 text-center">Add expenses to see the split.</p>}
          </div>
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add expense">
        <div className="grid sm:grid-cols-2 gap-3.5">
          <Field label="Category">
            <select className="inp" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Date"><input type="date" className="inp" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Description" className="sm:col-span-2"><input className="inp" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. MSEB bill" autoFocus /></Field>
          <Field label="Amount (₹)"><input type="number" className="inp" value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value || 0 })} /></Field>
          <Field label="Payment method">
            <select className="inp" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PayMethod })}>
              <option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank</option><option value="other">Other</option>
            </select>
          </Field>
          <Field label="Note (bill no., attachment ref…)" className="sm:col-span-2"><input className="inp" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <Btn variant="outline" onClick={() => setOpen(false)}>Cancel</Btn>
          <Btn onClick={() => { if (addExpense(f)) { setOpen(false); setF({ date: todayISO(), category: "Rent", description: "", amount: 0, method: "cash", note: "" }); } }}><Flame size={14} /> Save expense</Btn>
        </div>
      </Modal>
      <Confirm
        open={!!delExp}
        onClose={() => setDelExp(null)}
        danger
        yesLabel="Yes, delete expense"
        title={`Delete ${delExp?.description || delExp?.category} expense?`}
        sub={delExp ? `Are you sure you want to delete this ₹${delExp.amount.toLocaleString("en-IN")} expense on ${fmtDateFull(delExp.date)}?` : ""}
        onYes={() => delExp && deleteExpense(delExp.id)}
      />
    </div>
  );
}
