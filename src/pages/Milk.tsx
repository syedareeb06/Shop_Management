import { useMemo, useRef, useState } from "react";
import { Plus, Wand2, Download, Trash2, Pencil, Milk as MilkIcon, IndianRupee, FileBarChart2 } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, Tabs, MonthNav, SearchBox, Modal, Field, Confirm, Avatar } from "../components/ui";
import { inr, qty, fmtDateFull } from "../lib/format";
import { daysInMonth, monthNow, todayISO, pad, milkForMonth, rateForDate, monthLabel } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import type { MilkRate } from "../lib/types";

function DayCell({ customerId, date, entry, editable }: { customerId: string; date: string; entry?: { qty: number; absent: boolean }; editable: boolean }) {
  const setMilkEntry = useApp((s) => s.setMilkEntry);
  const [val, setVal] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const display = val !== null ? val : entry ? (entry.absent ? "A" : entry.qty === 0 ? "0" : String(entry.qty)) : "";
  const commit = () => {
    if (val === null) return;
    if (val.trim() === display && entry) { setVal(null); return; }   // unchanged — no audit noise
    setMilkEntry(customerId, date, val);
    setVal(null);
  };
  if (!editable) {
    return <div className={`mcell flex items-center justify-center pointer-events-none ${entry?.absent ? "mcell-absent" : ""} ${entry && !entry.absent && entry.qty === 0 ? "mcell-zero" : ""}`}>{display}</div>;
  }
  return (
    <input
      ref={ref}
      className={`mcell ${entry?.absent ? "mcell-absent" : ""} ${entry && !entry.absent && entry.qty === 0 ? "mcell-zero" : ""}`}
      value={display}
      placeholder="·"
      onChange={(e) => setVal(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") { commit(); (e.target as HTMLInputElement).blur(); }
        if (e.key === "Escape") setVal(null);
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          commit();
          const cell = (e.target as HTMLInputElement).closest("[data-row]")?.querySelector(
            `input[data-day="${+date.slice(8, 10) + (e.key === "ArrowRight" ? 1 : -1)}"]`
          ) as HTMLInputElement | null;
          cell?.focus(); cell?.select();
        }
      }}
      onFocus={(e) => e.target.select()}
      data-day={+date.slice(8, 10)}
      inputMode="decimal"
    />
  );
}

function MilkSheet() {
  const db = useDb();
  const { canDo, applyMilkPlan, toast } = useApp();
  const [month, setMonth] = useState(monthNow());
  const [q, setQ] = useState("");
  const editable = canDo("milk.edit");
  const t = todayISO();

  const days = daysInMonth(month);
  const customers = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.customers
      .filter((c) => (c.active || db.milkEntries.some((e) => e.customerId === c.id && e.date.startsWith(month))))
      .filter((c) => !s || c.name.toLowerCase().includes(s) || c.code.toLowerCase().includes(s))
      .map((c) => {
        const m = milkForMonth(db.milkEntries, db.milkRates, c.id, month);
        const map = new Map(db.milkEntries.filter((e) => e.customerId === c.id && e.date.startsWith(month)).map((e) => [e.date, e]));
        return { c, m, map };
      })
      .sort((a, b) => a.c.name.localeCompare(b.c.name));
  }, [db, month, q]);

  const footer = useMemo(() => {
    const perDay: { litres: number; amount: number }[] = Array.from({ length: days }, () => ({ litres: 0, amount: 0 }));
    for (const { c, map } of customers) {
      for (let d = 1; d <= days; d++) {
        const e = map.get(`${month}-${pad(d)}`);
        if (e && !e.absent) { perDay[d - 1].litres += e.qty; perDay[d - 1].amount += e.amount; }
      }
    }
    return perDay;
  }, [customers, month, days]);

  const monthTotal = footer.reduce((a, b) => ({ litres: a.litres + b.litres, amount: a.amount + b.amount }), { litres: 0, amount: 0 });

  return (
    <Card>
      <CardHead
        title={`Daily milk sheet — ${monthLabel(month)}`}
        sub={<>Type <Badge tone="cream">1</Badge> <Badge tone="cream">0.5</Badge> <Badge tone="cream">2</Badge> for litres, <Badge tone="bad">A</Badge> for absent, clear for no entry. Amounts use the rate valid on each date.</>}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <MonthNav month={month} onChange={setMonth} />
            <SearchBox value={q} onChange={setQ} placeholder="Filter customer…" className="w-[160px]" />
            {editable && (
              <Btn size="sm" variant="cream" onClick={() => {
                const n = applyMilkPlan(month);
                toast(n ? `Recurring plan filled ${n} missing entries — adjust exceptions in the grid` : "Plan already applied — all days have entries", n ? "ok" : "info");
              }}><Wand2 size={13} /> Apply plan</Btn>
            )}
            <Btn size="sm" variant="outline" onClick={() => exportXLSX(`milk-sheet-${month}`, [{
              name: monthLabel(month),
              rows: customers.map(({ c, m, map }) => ({
                Customer: c.name, Code: c.code,
                ...Object.fromEntries(Array.from({ length: days }, (_, i) => {
                  const e = map.get(`${month}-${pad(i + 1)}`);
                  return [String(i + 1), e ? (e.absent ? "A" : e.qty) : ""];
                })),
                "Total L": m.litres, "Amount (₹)": m.amount, "Rate note": "per-day rate applied",
              })),
            }])}><Download size={13} /> Excel</Btn>
          </div>
        }
      />
      <div className="overflow-auto max-h-[560px] pb-2">
        <table className="border-separate border-spacing-0" style={{ fontSize: 12 }}>
          <thead>
            <tr>
              <th className="sticky left-0 z-20 bg-paper dark:bg-dcard px-3 py-2 text-left text-[11px] uppercase tracking-wider text-mute border-b border-line dark:border-dline min-w-[170px]">Customer</th>
              {Array.from({ length: days }, (_, i) => {
                const date = `${month}-${pad(i + 1)}`;
                const isToday = date === t;
                const sun = new Date(date + "T00:00:00").getDay() === 0;
                return (
                  <th key={i} className={`px-1 py-2 text-center border-b border-line dark:border-dline font-bold num ${isToday ? "bg-cream-100 dark:bg-cream-500/20 text-cream-700 dark:text-cream-400" : sun ? "text-bad-500" : "text-mute dark:text-dmute"}`} style={{ minWidth: 36 }}>
                    {i + 1}
                  </th>
                );
              })}
              <th className="px-3 py-2 text-right border-b border-l border-line dark:border-dline text-[11px] uppercase tracking-wider text-mute sticky right-[76px] bg-paper dark:bg-dcard z-10">Total L</th>
              <th className="px-3 py-2 text-right border-b border-line dark:border-dline text-[11px] uppercase tracking-wider text-mute sticky right-0 bg-paper dark:bg-dcard z-10">Amount</th>
            </tr>
          </thead>
          <tbody>
            {customers.map(({ c, m, map }) => (
              <tr key={c.id} data-row>
                <td className="sticky left-0 z-10 bg-card dark:bg-dcard border-b border-line dark:border-dline px-3 py-1">
                  <div className="flex items-center gap-2">
                    <Avatar name={c.name} size={26} />
                    <div className="leading-tight">
                      <p className="font-semibold text-[12.5px] whitespace-nowrap">{c.name}</p>
                      <p className="text-[10px] text-mute dark:text-dmute num">plan {c.defaultMilkQty} L · {m.absents} absent</p>
                    </div>
                  </div>
                </td>
                {Array.from({ length: days }, (_, i) => {
                  const date = `${month}-${pad(i + 1)}`;
                  const e = map.get(date);
                  const isToday = date === t;
                  return (
                    <td key={i} className={`px-[3px] py-1 border-b border-line dark:border-dline text-center ${isToday ? "bg-cream-100/70 dark:bg-cream-500/10" : ""}`}>
                      {date <= t || editable ? <DayCell customerId={c.id} date={date} entry={e} editable={editable && date <= t} /> : <span className="text-mute">·</span>}
                    </td>
                  );
                })}
                <td className="num font-bold text-right px-3 border-b border-l border-line dark:border-dline sticky right-[76px] bg-card dark:bg-dcard">{qty(m.litres)}</td>
                <td className="num font-bold text-right px-3 border-b border-line dark:border-dline text-pine-700 dark:text-pine-300 sticky right-0 bg-card dark:bg-dcard">{inr(m.amount)}</td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr><td colSpan={days + 3} className="text-center text-mute dark:text-dmute py-8 text-sm">No customers match — adjust the filter.</td></tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="sticky left-0 z-10 bg-pine-50 dark:bg-pine-900/40 border-t-2 border-pine-200 dark:border-pine-800 px-3 py-2 font-display font-bold text-[12px]">Shop total</td>
              {footer.map((f, i) => (
                <td key={i} className={`num text-center text-[10.5px] font-semibold border-t-2 border-pine-200 dark:border-pine-800 bg-pine-50 dark:bg-pine-900/40 px-1 py-2 ${f.litres === 0 ? "text-mute" : "text-pine-700 dark:text-pine-300"}`}>
                  {f.litres ? qty(f.litres) : ""}
                </td>
              ))}
              <td className="num font-bold text-right px-3 border-t-2 border-l border-pine-200 dark:border-pine-800 bg-pine-50 dark:bg-pine-900/40">{qty(monthTotal.litres)}</td>
              <td className="num font-bold text-right px-3 border-t-2 border-pine-200 dark:border-pine-800 bg-cream-100 dark:bg-cream-500/15 text-cream-700 dark:text-cream-400">{inr(monthTotal.amount)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

function RateForm({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: MilkRate }) {
  const db = useDb();
  const saveRate = useApp((s) => s.saveRate);
  const [f, setF] = useState({ startDate: editing?.startDate ?? `${monthNow()}-01`, rate: editing?.rate ?? 60, customerId: editing?.customerId ?? "" });
  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit milk rate" : "New milk rate"} sub="Old entries keep the rate they were saved with — history is never recalculated">
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="Starts from"><input type="date" className="inp" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
        <Field label="Rate per litre (₹)"><input type="number" className="inp" value={f.rate} onChange={(e) => setF({ ...f, rate: +e.target.value || 0 })} /></Field>
        <Field label="Applies to" className="col-span-2">
          <select className="inp" value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}>
            <option value="">All customers (shop default)</option>
            {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name} — special rate</option>)}
          </select>
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (f.rate <= 0) { useApp.getState().toast("Enter a valid rate", "bad"); return; } saveRate({ startDate: f.startDate, rate: f.rate, customerId: f.customerId || undefined }, editing?.id); onClose(); }}>Save rate</Btn>
      </div>
    </Modal>
  );
}

function RatesTab() {
  const db = useDb();
  const { deleteRate, canDo } = useApp();
  const [form, setForm] = useState<{ open: boolean; editing?: MilkRate }>({ open: false });
  const [del, setDel] = useState<MilkRate | null>(null);
  const manage = canDo("rates.manage");
  const sorted = [...db.milkRates].sort((a, b) => (a.customerId ?? "").localeCompare(b.customerId ?? "") || b.startDate.localeCompare(a.startDate));
  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2">
        <CardHead title="Rate cards" sub="Each rate applies from its start date until the next one begins. Customer-specific rates override the shop default."
          right={manage && <Btn size="sm" onClick={() => setForm({ open: true })}><Plus size={13} /> New rate</Btn>} />
        <div className="px-3 pb-3 space-y-2">
          {sorted.map((r) => {
            const cust = r.customerId ? db.customers.find((c) => c.id === r.customerId) : null;
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-[12px] border border-line dark:border-dline px-4 py-3 hover:border-pine-400 transition-colors">
                <span className="num font-display font-bold text-2xl text-pine-700 dark:text-pine-300 w-24">₹{r.rate}<span className="text-xs text-mute font-body font-normal">/L</span></span>
                <div className="flex-1 min-w-[160px]">
                  <p className="text-[13px] font-semibold">{cust ? `${cust.name} — special rate` : "Shop default (all customers)"}</p>
                  <p className="text-[11.5px] text-mute dark:text-dmute num">{fmtDateFull(r.startDate)} → {r.endDate ? fmtDateFull(r.endDate) : "till further notice"}</p>
                </div>
                {r.endDate ? <Badge tone="neutral">closed range</Badge> : <Badge tone="ok">active</Badge>}
                {manage && (
                  <div className="flex gap-1">
                    <button className="p-1.5 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40" onClick={() => setForm({ open: true, editing: r })}><Pencil size={14} /></button>
                    <button className="p-1.5 rounded-lg text-bad-500 hover:bg-bad-100 dark:hover:bg-bad-500/15" onClick={() => setDel(r)}><Trash2 size={14} /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
      <Card className="p-4 h-fit">
        <p className="font-display font-semibold text-sm flex items-center gap-2"><IndianRupee size={15} className="text-cream-600" /> How pricing works</p>
        <ul className="text-[12.5px] text-inksoft dark:text-dmute mt-2.5 space-y-2 leading-relaxed">
          <li>• <b>Daily rate:</b> the rate valid on a given date is applied to that day's milk. Example: 1–15 Aug @ ₹58, 16–31 Aug @ ₹60.</li>
          <li>• <b>Customer rates:</b> agreed special rates override the default for that customer only.</li>
          <li>• <b>History protection:</b> every milk entry stores its rate & amount when saved. Editing today's rate never changes old records.</li>
          <li>• New rate ranges automatically close the previous open range.</li>
        </ul>
      </Card>
      {form.open && <RateForm open onClose={() => setForm({ open: false })} editing={form.editing} />}
      <Confirm open={!!del} onClose={() => setDel(null)} danger yesLabel="Remove rate"
        title={`Remove ₹${del?.rate}/L range?`}
        sub="Existing milk entries keep their saved amounts; future days will fall back to the previous or default range."
        onYes={() => del && deleteRate(del.id)} />
    </div>
  );
}

function ReportsTab() {
  const db = useDb();
  const [month, setMonth] = useState(monthNow());
  const rows = useMemo(() =>
    db.customers
      .map((c) => ({ c, m: milkForMonth(db.milkEntries, db.milkRates, c.id, month) }))
      .filter((r) => r.m.litres > 0 || r.m.absents > 0 || r.c.active)
      .sort((a, b) => b.m.amount - a.m.amount),
    [db, month]);
  const tot = rows.reduce((a, r) => ({ l: a.l + r.m.litres, amt: a.amt + r.m.amount, abs: a.abs + r.m.absents }), { l: 0, amt: 0, abs: 0 });
  const maxAmt = Math.max(1, ...rows.map((r) => r.m.amount));
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <MonthNav month={month} onChange={setMonth} />
        <Btn size="sm" variant="outline" onClick={() => exportXLSX(`milk-report-${month}`, [{ name: "Milk report", rows: rows.map(({ c, m }) => ({ Customer: c.name, Code: c.code, "Litres": m.litres, "Absent days": m.absents, "Milk amount (₹)": m.amount })) }])}><Download size={13} /> Export Excel</Btn>
      </div>
      <div className="grid sm:grid-cols-3 gap-3 mb-4 stagger">
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Total milk sold</p><p className="num font-display font-bold text-2xl mt-1">{qty(tot.l)} L</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Milk revenue</p><p className="num font-display font-bold text-2xl mt-1 text-pine-700 dark:text-pine-300">{inr(tot.amt)}</p></Card>
        <Card className="p-4"><p className="text-[11px] font-bold uppercase tracking-widest text-mute">Absent days</p><p className="num font-display font-bold text-2xl mt-1 text-warn-600">{tot.abs}</p></Card>
      </div>
      <Card>
        <CardHead title={`Customer-wise milk — ${monthLabel(month)}`} />
        <div className="px-4 pb-4 space-y-2.5">
          {rows.filter((r) => r.m.litres > 0 || r.m.absents > 0).map(({ c, m }) => (
            <div key={c.id} className="flex items-center gap-3">
              <span className="w-[150px] sm:w-[190px] text-[13px] font-semibold truncate">{c.name}</span>
              <div className="flex-1 h-6 rounded-md bg-pine-50 dark:bg-dcard2 overflow-hidden relative">
                <div className="h-full rounded-md bg-gradient-to-r from-pine-500 to-pine-400 transition-all duration-500" style={{ width: `${(m.amount / maxAmt) * 100}%` }} />
                <span className="absolute inset-0 flex items-center px-2 text-[10.5px] font-bold num text-ink dark:text-dink">{qty(m.litres)} L</span>
              </div>
              <span className="num font-bold text-[13px] w-[84px] text-right">{inr(m.amount)}</span>
              {m.absents > 0 && <Badge tone="bad">{m.absents} A</Badge>}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function MilkPage() {
  const { params } = useApp();
  const [tab, setTab] = useState(params.tab ?? "sheet");
  return (
    <div>
      <PageHead title="Milk Book" sub="Daily quantities, absences, rates and monthly milk revenue — the heart of the shop" />
      <Tabs active={tab} onChange={setTab} tabs={[
        { id: "sheet", label: "Daily Milk Sheet", icon: MilkIcon },
        { id: "rates", label: "Milk Rates", icon: IndianRupee },
        { id: "reports", label: "Milk Reports", icon: FileBarChart2 },
      ]} />
      <div className="mt-4 anim-rise">
        {tab === "sheet" && <MilkSheet />}
        {tab === "rates" && <RatesTab />}
        {tab === "reports" && <ReportsTab />}
      </div>
    </div>
  );
}
