import { useMemo, useState } from "react";
import { Plus, Pencil, Wallet, IndianRupee, UserRound, Download } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, StatusBadge, Tabs, MonthNav, Modal, Field, TableWrap, Avatar, Confirm } from "../components/ui";
import { inr, fmtDateFull, METHOD_LABEL } from "../lib/format";
import { monthNow, monthLabel, salaryStatus, todayISO } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import type { Worker, PayMethod } from "../lib/types";

function WorkerForm({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: Worker }) {
  const saveWorker = useApp((s) => s.saveWorker);
  const [f, setF] = useState({
    name: editing?.name ?? "", mobile: editing?.mobile ?? "", role: editing?.role ?? "Helper",
    joiningDate: editing?.joiningDate ?? todayISO(), monthlySalary: editing?.monthlySalary ?? 12000, notes: editing?.notes ?? "", active: editing?.active ?? true,
  });
  const [confirmDeact, setConfirmDeact] = useState(false);
  const doSave = () => { if (saveWorker(f, editing?.id)) onClose(); };
  return (
    <>
    <Modal open={open} onClose={onClose} title={editing ? `Edit ${editing.name}` : "Add worker"}>
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Full name" className="sm:col-span-2"><input className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <Field label="Mobile"><input className="inp" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })} /></Field>
        <Field label="Role"><input className="inp" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder="Delivery boy / Helper" /></Field>
        <Field label="Joining date"><input type="date" className="inp" value={f.joiningDate} onChange={(e) => setF({ ...f, joiningDate: e.target.value })} /></Field>
        <Field label="Monthly salary (₹)"><input type="number" className="inp" value={f.monthlySalary} onChange={(e) => setF({ ...f, monthlySalary: +e.target.value || 0 })} /></Field>
        <Field label="Notes" className="sm:col-span-2"><input className="inp" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {editing && (
          <label className="sm:col-span-2 flex items-center gap-2 text-[13px] font-medium cursor-pointer">
            <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="accent-pine-600 w-4 h-4 rounded" />
            Active worker
          </label>
        )}
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => {
          if (!f.name.trim()) { useApp.getState().toast("Enter worker name", "bad"); return; }
          if (editing && editing.active && !f.active) { setConfirmDeact(true); return; }
          doSave();
        }}>{editing ? "Save" : "Add worker"}</Btn>
      </div>
    </Modal>
    <Confirm
      open={confirmDeact}
      onClose={() => setConfirmDeact(false)}
      danger
      yesLabel="Yes, deactivate worker"
      title={`Deactivate ${editing?.name}?`}
      sub="Are you sure you are doing this right? Past salary and advance history stay preserved."
      onYes={doSave}
    />
    </>
  );
}

function AdvanceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const db = useDb();
  const addAdvance = useApp((s) => s.addAdvance);
  const [f, setF] = useState({ workerId: db.workers[0]?.id ?? "", date: todayISO(), amount: 0, reason: "", method: "cash" as PayMethod });
  return (
    <Modal open={open} onClose={onClose} title="Record daily advance" sub="Advances are deducted from the month's salary payable">
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Worker" className="sm:col-span-2">
          <select className="inp" value={f.workerId} onChange={(e) => setF({ ...f, workerId: e.target.value })}>
            {db.workers.filter((w) => w.active).map((w) => <option key={w.id} value={w.id}>{w.name} — {w.role}</option>)}
          </select>
        </Field>
        <Field label="Amount (₹)"><input type="number" className="inp" value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value || 0 })} autoFocus /></Field>
        <Field label="Date"><input type="date" className="inp" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Reason"><input className="inp" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. Auto fare" /></Field>
        <Field label="Method">
          <select className="inp" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PayMethod })}>
            <option value="cash">Cash</option><option value="upi">UPI</option><option value="other">Other</option>
          </select>
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (addAdvance(f)) onClose(); }}>Save advance</Btn>
      </div>
    </Modal>
  );
}

function PaySalaryModal({ workerId, month, onClose }: { workerId: string; month: string; onClose: () => void }) {
  const db = useDb();
  const addSalaryPayment = useApp((s) => s.addSalaryPayment);
  const st = salaryStatus(db, workerId, month);
  const w = db.workers.find((x) => x.id === workerId)!;
  const [f, setF] = useState({ amount: st.remaining, date: todayISO(), method: "cash" as PayMethod });
  return (
    <Modal open onClose={onClose} title={`Pay salary — ${w.name}`} sub={`${monthLabel(month)} · payable ${inr(st.payable)} · already paid ${inr(st.paid)}`}>
      <div className="rounded-[10px] bg-pine-50 dark:bg-pine-900/25 px-4 py-3 text-[13px] space-y-1">
        <div className="flex justify-between"><span>Monthly salary</span><span className="num font-semibold">{inr(st.salary)}</span></div>
        <div className="flex justify-between text-bad-600 dark:text-red-300"><span>− Advances this month</span><span className="num">{inr(st.advances)}</span></div>
        <div className="flex justify-between font-bold border-t border-line dark:border-dline pt-1 mt-1"><span>= Salary payable</span><span className="num">{inr(st.payable)}</span></div>
        <div className="flex justify-between text-ok-600"><span>− Already paid</span><span className="num">{inr(st.paid)}</span></div>
        <div className="flex justify-between font-bold text-cream-700 dark:text-cream-400"><span>Remaining</span><span className="num">{inr(st.remaining)}</span></div>
      </div>
      <div className="grid sm:grid-cols-3 gap-3 mt-4">
        <Field label="Amount (₹)"><input type="number" className="inp" value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value || 0 })} /></Field>
        <Field label="Date"><input type="date" className="inp" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Method">
          <select className="inp" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PayMethod })}>
            <option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank</option>
          </select>
        </Field>
      </div>
      <p className="text-[11.5px] text-mute dark:text-dmute mt-2">Partial payments allowed — status updates automatically (Pending → Partially Paid → Paid).</p>
      <div className="flex justify-end gap-2 mt-4">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (addSalaryPayment({ workerId, month, ...f })) onClose(); }}><Wallet size={14} /> Record payment</Btn>
      </div>
    </Modal>
  );
}

export default function Staff() {
  const db = useDb();
  const { params } = useApp();
  const [tab, setTab] = useState(params.tab ?? "workers");
  const [month, setMonth] = useState(monthNow());
  const [form, setForm] = useState<{ open: boolean; editing?: Worker }>({ open: false });
  const [advOpen, setAdvOpen] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);

  const monthAdv = (wid: string) => db.advances.filter((a) => a.workerId === wid && a.date.startsWith(month)).reduce((s, a) => s + a.amount, 0);
  const staffStats = useMemo(() => {
    const act = db.workers.filter((w) => w.active);
    const totalSalary = act.reduce((s, w) => s + w.monthlySalary, 0);
    const advances = act.reduce((s, w) => s + monthAdv(w.id), 0);
    const statuses = act.map((w) => salaryStatus(db, w.id, month));
    const pending = statuses.reduce((s, x) => s + Math.max(0, x.remaining), 0);
    const paid = statuses.reduce((s, x) => s + x.paid, 0);
    return { totalSalary, advances, pending, paid };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, month]);

  return (
    <div>
      <PageHead title="Staff & Salaries" sub={`${db.workers.filter((w) => w.active).length} active workers · ${monthLabel(month)}`}>
        <Btn variant="outline" onClick={() => exportXLSX(`staff-${month}`, [
          { name: "Salary", rows: db.workers.map((w) => { const st = salaryStatus(db, w.id, month); return ({ Worker: w.name, Role: w.role, Salary: st.salary, Advances: st.advances, Payable: st.payable, Paid: st.paid, Remaining: Math.max(0, st.remaining), Status: st.status }); }) },
          { name: "Advances", rows: db.advances.map((a) => ({ Worker: db.workers.find((w) => w.id === a.workerId)?.name, Date: a.date, Amount: a.amount, Reason: a.reason, Method: a.method })) },
        ])}><Download size={14} /> Excel</Btn>
        <Btn variant="soft" onClick={() => setAdvOpen(true)}><Wallet size={14} /> Record advance</Btn>
        <Btn onClick={() => setForm({ open: true })}><Plus size={15} /> Add worker</Btn>
      </PageHead>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4 stagger">
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Monthly salaries</p><p className="num font-display font-bold text-xl mt-1">{inr(staffStats.totalSalary)}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Advances ({monthLabel(month)})</p><p className="num font-display font-bold text-xl mt-1 text-warn-600">{inr(staffStats.advances)}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Paid out</p><p className="num font-display font-bold text-xl mt-1 text-ok-600">{inr(staffStats.paid)}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Salaries pending</p><p className="num font-display font-bold text-xl mt-1 text-bad-600 dark:text-red-300">{inr(staffStats.pending)}</p></Card>
      </div>

      <Tabs active={tab} onChange={setTab} tabs={[
        { id: "workers", label: "Workers", icon: UserRound },
        { id: "advances", label: "Daily Advances", icon: Wallet },
        { id: "salaries", label: "Salaries", icon: IndianRupee },
      ]} />

      {tab === "workers" && (
        <TableWrap className="mt-4">
          <table className="tbl">
            <thead><tr><th>Worker</th><th>Role</th><th className="hidden md:table-cell">Joined</th><th className="text-right">Monthly salary</th><th className="text-right">Advances ({monthLabel(month).split(" ")[0]})</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {db.workers.map((w) => (
                <tr key={w.id}>
                  <td><div className="flex items-center gap-2.5"><Avatar name={w.name} size={32} tone="cream" /><div><p className="font-semibold text-[13.5px]">{w.name}</p><p className="text-[11px] text-mute dark:text-dmute num">{w.code} · {w.mobile}</p></div></div></td>
                  <td>{w.role}</td>
                  <td className="num text-xs hidden md:table-cell">{fmtDateFull(w.joiningDate)}</td>
                  <td className="num text-right font-bold">{inr(w.monthlySalary)}</td>
                  <td className="num text-right text-warn-600">{inr(monthAdv(w.id))}</td>
                  <td><StatusBadge status={w.active ? "active" : "inactive"} /></td>
                  <td className="text-right"><button type="button" aria-label={`Edit staff member ${w.name}`} className="p-2 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40 cursor-pointer" onClick={() => setForm({ open: true, editing: w })}><Pencil size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      {tab === "advances" && (
        <Card className="mt-4">
          <CardHead title="Advance history" sub="Money given to workers during the month — deducted from salary" right={<MonthNav month={month} onChange={setMonth} />} />
          <TableWrap className="!border-0 !shadow-none" maxHeight="440px">
            <table className="tbl">
              <thead><tr><th>Date</th><th>Worker</th><th>Reason</th><th>Method</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {db.advances.filter((a) => a.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date)).map((a) => (
                  <tr key={a.id}>
                    <td className="num text-xs">{fmtDateFull(a.date)}</td>
                    <td className="font-semibold">{db.workers.find((w) => w.id === a.workerId)?.name}</td>
                    <td className="text-[12.5px]">{a.reason || "—"}</td>
                    <td><Badge tone="neutral">{METHOD_LABEL[a.method]}</Badge></td>
                    <td className="num text-right font-bold text-warn-600">{inr(a.amount)}</td>
                  </tr>
                ))}
                {db.advances.filter((a) => a.date.startsWith(month)).length === 0 && <tr><td colSpan={5}><div className="py-10 text-center text-sm text-mute">No advances in {monthLabel(month)}.</div></td></tr>}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}

      {tab === "salaries" && (
        <Card className="mt-4">
          <CardHead title="Salary sheet" sub="Salary − advances = payable · partial payments supported" right={<MonthNav month={month} onChange={setMonth} />} />
          <TableWrap className="!border-0 !shadow-none">
            <table className="tbl">
              <thead><tr><th>Worker</th><th className="text-right">Salary</th><th className="text-right">Advances</th><th className="text-right">Payable</th><th className="text-right">Paid</th><th className="text-right">Remaining</th><th>Status</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {db.workers.map((w) => {
                  const st = salaryStatus(db, w.id, month);
                  return (
                    <tr key={w.id}>
                      <td><div className="flex items-center gap-2.5"><Avatar name={w.name} size={30} tone="cream" /><span className="font-semibold text-[13.5px]">{w.name}</span></div></td>
                      <td className="num text-right">{inr(st.salary)}</td>
                      <td className="num text-right text-warn-600">− {inr(st.advances)}</td>
                      <td className="num text-right font-bold">{inr(st.payable)}</td>
                      <td className="num text-right text-ok-600">{inr(st.paid)}</td>
                      <td className={`num text-right font-bold ${st.remaining > 0 ? "text-bad-600 dark:text-red-300" : "text-ok-600"}`}>{inr(Math.max(0, st.remaining))}</td>
                      <td><StatusBadge status={st.status} /></td>
                      <td className="text-right">{st.remaining > 0 ? <Btn size="xs" onClick={() => setPaying(w.id)}><Wallet size={11} /> Pay</Btn> : <span className="text-[11px] text-mute">Settled ✓</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}

      {form.open && <WorkerForm open onClose={() => setForm({ open: false })} editing={form.editing} />}
      {advOpen && <AdvanceModal open onClose={() => setAdvOpen(false)} />}
      {paying && <PaySalaryModal workerId={paying} month={month} onClose={() => setPaying(null)} />}
    </div>
  );
}
