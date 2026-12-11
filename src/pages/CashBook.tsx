import { useMemo, useState } from "react";
import { Wallet, ArrowDownLeft, ArrowUpRight, Lock, CheckCircle2, AlertTriangle, Download, Store, Printer } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, Modal, Field, TableWrap, StatusBadge } from "../components/ui";
import { CashReportModal } from "../components/docmodals";
import { useT } from "../lib/i18n";
import SlideCommit from "../components/reactbits/SlideCommit";
import { inr, fmtDateFull, METHOD_LABEL } from "../lib/format";
import { dayCash, todayISO, shiftDate } from "../lib/calc";
import { exportXLSX } from "../lib/excel";

/** Manually typed counter sales for the day: cash + online (UPI / card / bank) */
function DailySalesCard({ date }: { date: string }) {
  const db = useDb();
  const { saveDailySale, canDo } = useApp();
  const existing = db.dailySales.find((x) => x.date === date);
  const [cash, setCash] = useState(existing?.cash ?? 0);
  const [online, setOnline] = useState(existing?.online ?? 0);
  const [note, setNote] = useState(existing?.note ?? "");
  const allowed = canDo("cash.manage") || canDo("payments.record");
  const dirty = !existing || existing.cash !== cash || existing.online !== online || existing.note !== note;
  return (
    <Card className="mt-4">
      <CardHead
        title="Daily sales (enter by hand)"
        sub={`Counter / walk-in sales for ${fmtDateFull(date)} — cash goes into the drawer, online goes to UPI / bank`}
        right={<Badge tone="info"><Store size={11} /> {inr(cash + online)} total</Badge>}
      />
      <div className="px-4 pb-4">
        <div className="grid sm:grid-cols-4 gap-3">
          <Field label="Cash sales (₹)"><input type="number" className="inp" value={cash} disabled={!allowed} onChange={(e) => setCash(+e.target.value || 0)} /></Field>
          <Field label="Online sales (₹)"><input type="number" className="inp" value={online} disabled={!allowed} onChange={(e) => setOnline(+e.target.value || 0)} /></Field>
          <Field label="Note" className="sm:col-span-2"><input className="inp" value={note} disabled={!allowed} onChange={(e) => setNote(e.target.value)} placeholder="optional" /></Field>
        </div>
        <div className="flex items-center gap-3 mt-3">
          {allowed && <Btn onClick={() => saveDailySale({ date, cash, online, note })} disabled={!dirty}>{existing ? "Update sales" : "Save sales"}</Btn>}
          <p className="text-[11.5px] text-mute dark:text-dmute">Cash sales are added to today's expected cash; online sales are shown under digital payments.</p>
        </div>
      </div>
    </Card>
  );
}

export default function CashBook() {
  const db = useDb();
  const { closeDay, canDo, theme } = useApp();
  const { t } = useT();
  const [date, setDate] = useState(todayISO());
  const [open, setOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [actual, setActual] = useState(0);
  const [note, setNote] = useState("");

  const dc = useMemo(() => dayCash(db, date), [db, date]);
  const inRows = db.payments.filter((p) => p.date === date && p.method === "cash");
  const outRows = [
    ...db.expenses.filter((e) => e.date === date && e.method === "cash").map((e) => ({ id: e.id, label: `Expense — ${e.category}${e.description ? ": " + e.description : ""}`, amount: e.amount })),
    ...db.advances.filter((a) => a.date === date && a.method === "cash").map((a) => ({ id: a.id, label: `Worker advance — ${db.workers.find((w) => w.id === a.workerId)?.name ?? "?"} (${a.reason})`, amount: a.amount })),
    ...db.supplierPayments.filter((s) => s.date === date && s.method === "cash").map((s) => ({ id: s.id, label: `Supplier payment — ${db.suppliers.find((x) => x.id === s.supplierId)?.name ?? "?"}`, amount: s.amount })),
    ...db.milkReceipts.filter((r) => r.date === date && r.method === "cash" && r.paid > 0).map((r) => ({ id: r.id, label: `Milk bought — ${db.suppliers.find((x) => x.id === r.supplierId)?.name ?? "?"} (${r.qty} L, ${r.shift})`, amount: r.paid })),
  ];
  const diff = dc.closing ? dc.closing.actual - dc.closing.expected : 0;

  return (
    <div>
      <PageHead title={t("Cash Book")} sub="Opening + cash in − cash out = expected closing · digital payments tracked separately">
        <Btn variant="outline" onClick={() => setReportOpen(true)}><Printer size={14} /> {t("Print Day Report")}</Btn>
        <Btn variant="outline" onClick={() => exportXLSX("cash-closings", [{ name: "Closings", rows: db.closings.map((c) => ({ Date: c.date, Opening: c.opening, "Cash in": c.cashIn, "Cash out": c.cashOut, Expected: c.expected, "Left in box": c.actual, Difference: +(c.actual - c.expected).toFixed(2), Note: c.note, "Closed by": c.closedBy })) }])}><Download size={14} /> {t("Excel")}</Btn>
        {canDo("cash.manage") && !dc.closing && <Btn onClick={() => { setActual(dc.expected); setNote(""); setOpen(true); }}><Lock size={14} /> {t("Close day — cash in box")}</Btn>}
      </PageHead>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <input type="date" className="inp !w-auto" value={date} max={todayISO()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <div className="flex gap-1.5">
          <Btn size="sm" variant="ghost" onClick={() => setDate(shiftDate(date, -1))}>← Prev day</Btn>
          {date !== todayISO() && <Btn size="sm" variant="ghost" onClick={() => setDate(todayISO())}>Today</Btn>}
        </div>
        {dc.closing ? (
          <Badge tone={diff === 0 ? "ok" : diff > 0 ? "info" : "bad"} className="!text-[12px] !px-3 !py-1">
            {diff === 0 ? <><CheckCircle2 size={12} /> Day closed — tallied</> : <><AlertTriangle size={12} /> {diff > 0 ? `Excess ${inr(diff)}` : `Short ${inr(Math.abs(diff))}`}</>}
          </Badge>
        ) : (
          <Badge tone="warn" className="!text-[12px] !px-3 !py-1"><AlertTriangle size={12} /> Closing pending</Badge>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 stagger">
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">{t("Opening cash")}</p><p className="num font-display font-bold text-xl mt-1">{inr(dc.opening)}</p><p className="text-[10.5px] text-mute mt-1">from previous closing</p></Card>
        <Card className="p-4 border-l-4 !border-l-ok-500"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">{t("Cash in")}</p><p className="num font-display font-bold text-xl mt-1 text-ok-600">+{inr(dc.cashIn)}</p><p className="text-[10.5px] text-mute mt-1">{inRows.length} customer payments</p></Card>
        <Card className="p-4 border-l-4 !border-l-bad-500"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">{t("Cash out")}</p><p className="num font-display font-bold text-xl mt-1 text-bad-600 dark:text-red-300">−{inr(dc.cashOut)}</p><p className="text-[10.5px] text-mute mt-1">{outRows.length} payments out</p></Card>
        <Card className="p-4 border-l-4 !border-l-info-500"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">{t("Expected in box")}</p><p className="num font-display font-bold text-xl mt-1 text-info-600">{inr(dc.expected)}</p><p className="text-[10.5px] text-mute mt-1">should be in the drawer</p></Card>
        <Card className={`p-4 border-l-4 ${dc.closing ? (diff === 0 ? "!border-l-ok-500" : "!border-l-warn-500") : "!border-l-line"}`}>
          <p className="text-[11px] font-bold uppercase tracking-widest text-mute">{t("Left in box")}</p>
          <p className="num font-display font-bold text-xl mt-1">{dc.closing ? inr(dc.closing.actual) : "—"}</p>
          <p className="text-[10.5px] text-mute mt-1">{dc.closing ? `by ${dc.closing.closedBy}` : "close the day to record tonight's cash"}</p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card>
          <CardHead title="Money in (cash)" sub="Customer payments and counter sales received in cash" right={<Badge tone="ok">{inr(dc.cashIn)}</Badge>} />
          <div className="px-3 pb-3 space-y-1">
            {dc.manualCash > 0 && (
              <div className="flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 text-[13px]">
                <span className="flex items-center gap-2 min-w-0"><ArrowDownLeft size={13} className="text-ok-600 shrink-0" /><span className="truncate font-medium">Counter sales (entered by hand)</span></span>
                <span className="num font-bold text-ok-600">+{inr(dc.manualCash)}</span>
              </div>
            )}
            {inRows.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 text-[13px]">
                <span className="flex items-center gap-2 min-w-0"><ArrowDownLeft size={13} className="text-ok-600 shrink-0" /><span className="truncate font-medium">{db.customers.find((c) => c.id === p.customerId)?.name}</span></span>
                <span className="num font-bold text-ok-600">+{inr(p.amount)}</span>
              </div>
            ))}
            {inRows.length === 0 && dc.manualCash === 0 && <p className="text-xs text-mute px-2 py-4 text-center">No cash received this day.</p>}
          </div>
        </Card>
        <Card>
          <CardHead title="Money out (cash)" sub="Expenses, advances & supplier payments" right={<Badge tone="bad">{inr(dc.cashOut)}</Badge>} />
          <div className="px-3 pb-3 space-y-1">
            {outRows.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 text-[13px]">
                <span className="flex items-center gap-2 min-w-0"><ArrowUpRight size={13} className="text-bad-500 shrink-0" /><span className="truncate font-medium">{r.label}</span></span>
                <span className="num font-bold text-bad-600 dark:text-red-300">−{inr(r.amount)}</span>
              </div>
            ))}
            {outRows.length === 0 && <p className="text-xs text-mute px-2 py-4 text-center">No cash went out this day.</p>}
          </div>
        </Card>
        <Card>
          <CardHead title="Digital payments" sub="Tracked separately for reconciliation" />
          <div className="px-4 pb-4 space-y-2.5">
            <div className="flex items-center justify-between rounded-[10px] bg-info-100 dark:bg-info-500/10 px-3.5 py-3"><span className="text-[13px] font-semibold text-info-600">UPI / online received{dc.manualOnline > 0 && <span className="block text-[10.5px] font-normal text-mute">incl. {inr(dc.manualOnline)} counter sales</span>}</span><span className="num font-bold text-[16px]">{inr(dc.upiIn)}</span></div>
            <div className="flex items-center justify-between rounded-[10px] bg-pine-100 dark:bg-pine-900/30 px-3.5 py-3"><span className="text-[13px] font-semibold text-pine-700 dark:text-pine-200">Bank transfer</span><span className="num font-bold text-[16px]">{inr(dc.bankIn)}</span></div>
            <p className="text-[11.5px] text-mute leading-relaxed">Digital money never enters the cash drawer — keep these figures for bank/UPI reconciliation at month end.</p>
          </div>
        </Card>
      </div>

      <DailySalesCard key={date + (db.dailySales.find((x) => x.date === date)?.id ?? "")} date={date} />

      <Card className="mt-4">
        <CardHead title="Closing history" sub="Every daily closing is stored permanently" />
        <TableWrap className="!border-0 !shadow-none !rounded-none" maxHeight="360px">
          <table className="tbl">
            <thead><tr><th>Date</th><th className="text-right">Opening</th><th className="text-right">In</th><th className="text-right">Out</th><th className="text-right">Expected</th><th className="text-right">Left in box</th><th>Status</th><th>Note</th></tr></thead>
            <tbody>
              {[...db.closings].sort((a, b) => b.date.localeCompare(a.date)).map((c) => {
                const d = c.actual - c.expected;
                return (
                  <tr key={c.id}>
                    <td className="num text-xs whitespace-nowrap font-semibold">{fmtDateFull(c.date)}</td>
                    <td className="num text-right">{inr(c.opening)}</td>
                    <td className="num text-right text-ok-600">{inr(c.cashIn)}</td>
                    <td className="num text-right text-bad-600 dark:text-red-300">{inr(c.cashOut)}</td>
                    <td className="num text-right font-semibold">{inr(c.expected)}</td>
                    <td className="num text-right font-bold">{inr(c.actual)}</td>
                    <td><StatusBadge status={d === 0 ? "tallied" : d > 0 ? "excess" : "short"} />{d !== 0 && <span className="num text-[11px] text-mute ml-1">{d > 0 ? "+" : ""}{inr(d)}</span>}</td>
                    <td className="text-[12px] text-mute">{c.note || "—"}</td>
                  </tr>
                );
              })}
              {db.closings.length === 0 && <tr><td colSpan={8}><div className="py-10 text-center text-sm text-mute">No closings recorded yet.</div></td></tr>}
            </tbody>
          </table>
        </TableWrap>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={`Close day — ${fmtDateFull(date)}`} sub="Count the cash that is left in the box tonight and confirm">
        <div className="rounded-[10px] bg-pine-50 dark:bg-pine-900/25 px-4 py-3 text-[13px] space-y-1.5">
          <div className="flex justify-between"><span>Opening cash</span><span className="num font-semibold">{inr(dc.opening)}</span></div>
          <div className="flex justify-between text-ok-600"><span>+ Cash in</span><span className="num">{inr(dc.cashIn)}</span></div>
          <div className="flex justify-between text-bad-600 dark:text-red-300"><span>− Cash out</span><span className="num">{inr(dc.cashOut)}</span></div>
          <div className="flex justify-between font-bold border-t border-line dark:border-dline pt-1.5"><span>Expected in the box</span><span className="num">{inr(dc.expected)}</span></div>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <Field label="Cash left in the box tonight (₹)"><input type="number" className="inp" value={actual} onChange={(e) => setActual(+e.target.value || 0)} autoFocus /></Field>
          <Field label="Note"><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Tallied / ₹20 short" /></Field>
        </div>
        {actual !== dc.expected && (
          <p className={`text-[12.5px] font-semibold mt-2 ${actual > dc.expected ? "text-info-600" : "text-bad-600 dark:text-red-300"}`}>
            Difference: {actual > dc.expected ? `excess ${inr(actual - dc.expected)}` : `short ${inr(dc.expected - actual)}`}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
          <Btn variant="outline" onClick={() => setOpen(false)}>Cancel</Btn>
          <SlideCommit
            key={date + String(open)}
            label="Slide to lock cash box"
            doneLabel="Day closed!"
            trackColor={theme === "dark" ? "#16211b" : "#0b4a31"}
            handleColor="#e0a93e"
            successColor="#16a34a"
            width={248}
            height={44}
            onConfirm={async () => {
              if (!closeDay({ date, actual, note })) throw new Error("Failed");
              await new Promise((r) => setTimeout(r, 450));
              setOpen(false);
            }}
          />
        </div>
      </Modal>
      {reportOpen && (
        <CashReportModal
          date={date}
          dc={dc}
          inRows={inRows}
          outRows={outRows}
          settings={db.settings}
          customerName={(id) => db.customers.find((c) => c.id === id)?.name ?? "?"}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  );
}
