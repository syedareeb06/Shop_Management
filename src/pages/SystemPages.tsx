import { useEffect, useMemo, useRef, useState } from "react";
import { Send, MessageCircle, Copy, Download, Upload, FileUp, FileDown, Database, RotateCcw, UserPlus, ShieldCheck, Save, KeyRound } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, Field, TableWrap, SearchBox, Avatar, Pagination, Confirm, StatusBadge, MonthNav, Modal } from "../components/ui";
import { inr, fmtDateFull, waLink, billMessage, reminderMessage, downloadText, todayISO as fToday } from "../lib/format";
import { customerBalance, monthNow, addMonths, monthLabel, todayISO, monthSummary } from "../lib/calc";
import { exportXLSX, importXLSX, validateCustomers, validateProducts, validateMilk, buildMilkSheets } from "../lib/excel";
import { buildSeed } from "../lib/seed";
import { isHashedPassword } from "../lib/auth";
import { openSafeExternal } from "../lib/sanitize";
import type { Role, Bill, User } from "../lib/types";
import { CloudCard } from "../components/CloudUI";

/* ================= WHATSAPP — bulk monthly payment messages ================= */
const validMobile = (m: string) => m.replace(/\D/g, "").length >= 10;

function BulkMonthly() {
  const db = useDb();
  const [month, setMonth] = useState(addMonths(monthNow(), -1));
  const [kind, setKind] = useState<"bill" | "reminder">("bill");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(() => new Set(db.customers.filter((c) => c.active && validMobile(c.mobile) && customerBalance(db, c.id) > 0).map((c) => c.id)));
  const [queue, setQueue] = useState<string[] | null>(null);
  const [pos, setPos] = useState(0);
  const [sent, setSent] = useState<Set<string>>(new Set());

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.customers
      .filter((c) => c.active && (!s || c.name.toLowerCase().includes(s) || c.code.toLowerCase().includes(s) || c.mobile.includes(s)))
      .map((c) => ({ c, sm: monthSummary(db, c.id, month), bal: customerBalance(db, c.id), ok: validMobile(c.mobile) }))
      .sort((a, b) => b.bal - a.bal || a.c.name.localeCompare(b.c.name));
  }, [db, month, q]);

  const messageFor = (id: string) => {
    const r = rows.find((x) => x.c.id === id) ?? { c: db.customers.find((x) => x.id === id)!, sm: monthSummary(db, id, month), bal: customerBalance(db, id) };
    // the pending amount in the message is what the customer owes right now (payments made after month end are respected)
    return kind === "bill"
      ? billMessage(db.settings, r.c, { ...r.sm, pending: r.bal } as unknown as Bill)
      : reminderMessage(db.settings, r.c, r.bal, month);
  };

  const toggle = (id: string) => setPicked((cur) => { const n = new Set(cur); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const sendable = rows.filter((r) => r.ok);
  const allPicked = sendable.length > 0 && sendable.every((r) => picked.has(r.c.id));
  const selectedCount = rows.filter((r) => picked.has(r.c.id) && r.ok).length;

  const start = () => {
    const ids = rows.filter((r) => picked.has(r.c.id) && r.ok).map((r) => r.c.id);
    if (!ids.length) { useApp.getState().toast("Tick at least one customer", "bad"); return; }
    setQueue(ids); setPos(0); setSent(new Set());
  };
  const current = queue && pos < queue.length ? db.customers.find((c) => c.id === queue[pos]) : null;
  const openCurrent = () => {
    if (!current) return;
    openSafeExternal(waLink(current.mobile, messageFor(current.id)));
    setSent((cur) => new Set(cur).add(current.id));
    setPos((p) => p + 1);
  };

  return (
    <Card className="mb-4">
      <CardHead
        title="Monthly payment messages — send to many"
        sub="Tick the customers, then send one by one. Each person gets their own amounts."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <MonthNav month={month} onChange={setMonth} />
            <div className="flex gap-1.5">
              {(["bill", "reminder"] as const).map((k) => (
                <button key={k} onClick={() => setKind(k)} className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${kind === k ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline"}`}>{k === "bill" ? "Full bill" : "Short reminder"}</button>
              ))}
            </div>
          </div>
        }
      />
      <div className="px-4 pb-2 flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Filter customers…" className="w-[180px]" />
        <Btn size="sm" variant="outline" onClick={() => setPicked(allPicked ? new Set() : new Set(sendable.map((r) => r.c.id)))}>{allPicked ? "Clear all" : "Select all"}</Btn>
        <Btn size="sm" variant="outline" onClick={() => setPicked(new Set(sendable.filter((r) => r.bal > 0).map((r) => r.c.id)))}>Only pending</Btn>
        <span className="ml-auto text-xs text-mute dark:text-dmute">{selectedCount} selected</span>
        <Btn onClick={start} disabled={selectedCount === 0}><Send size={14} /> Send to {selectedCount} selected</Btn>
      </div>

      {queue && (
        <div className="mx-4 mb-3 rounded-[12px] border border-ok-500/40 bg-ok-100 dark:bg-ok-500/10 p-3.5">
          {current ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">Message {pos + 1} of {queue.length} — {current.name}</p>
                <p className="text-[11.5px] text-mute dark:text-dmute">WhatsApp opens with the message ready; press Send there, come back and tap Next. (Browsers allow only one chat to open per tap.)</p>
              </div>
              <Btn onClick={openCurrent}><MessageCircle size={14} /> Open WhatsApp for {current.name.split(" ")[0]}</Btn>
              <Btn variant="outline" onClick={() => setPos((p) => p + 1)}>Skip</Btn>
              <Btn variant="ghost" onClick={() => setQueue(null)}>Stop</Btn>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-semibold">Done — {sent.size} chat{sent.size === 1 ? "" : "s"} opened{queue.length - sent.size ? `, ${queue.length - sent.size} skipped` : ""}.</p>
              <Btn variant="outline" onClick={() => setQueue(null)}>Close</Btn>
            </div>
          )}
        </div>
      )}

      <div className="px-3 pb-3 max-h-[380px] overflow-y-auto">
        {rows.map(({ c, sm, bal, ok }) => (
          <label key={c.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-left ${ok ? "cursor-pointer hover:bg-pine-50 dark:hover:bg-dcard2" : "opacity-55"}`}>
            <input type="checkbox" disabled={!ok} checked={picked.has(c.id) && ok} onChange={() => toggle(c.id)} />
            <Avatar name={c.name} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold truncate">{c.name}</span>
              <span className="block text-[11px] text-mute dark:text-dmute num">{ok ? c.mobile : "no valid mobile number"}</span>
            </span>
            <span className="hidden sm:block text-right text-[11px] text-mute dark:text-dmute num">{monthLabel(month)} bill<br /><b className="text-ink dark:text-dink text-[12.5px]">{inr(sm.total)}</b></span>
            <span className="w-[84px] text-right">{bal > 0 ? <span className="num font-bold text-[12.5px] text-bad-600 dark:text-red-300">{inr(bal)}</span> : <Badge tone="ok">clear</Badge>}</span>
            {sent.has(c.id) && <Badge tone="ok">opened</Badge>}
          </label>
        ))}
        {rows.length === 0 && <p className="text-center text-mute text-sm py-6">No customers match.</p>}
      </div>
    </Card>
  );
}

/* ================= WHATSAPP ================= */
export function WhatsAppPage() {
  const db = useDb();
  const { toast } = useApp();
  const [sel, setSel] = useState<string | null>(null);
  const [template, setTemplate] = useState<"bill" | "reminder">("reminder");
  const [text, setText] = useState("");

  const customers = useMemo(() =>
    db.customers.filter((c) => c.active).map((c) => ({ c, bal: customerBalance(db, c.id) })).sort((a, b) => b.bal - a.bal),
    [db]);
  const owing = customers.filter((x) => x.bal > 0);

  const pick = (id: string, tpl: "bill" | "reminder" = template) => {
    setSel(id);
    const c = db.customers.find((x) => x.id === id)!;
    const bal = customerBalance(db, c.id);
    const bill = [...db.bills].filter((b) => b.customerId === id).sort((a, b) => b.month.localeCompare(a.month))[0];
    setText(tpl === "bill" && bill ? billMessage(db.settings, c, bill) : reminderMessage(db.settings, c, bal, monthNow()));
  };

  const send = (mobile: string) => {
    if (!text.trim()) { toast("Message is empty", "bad"); return; }
    openSafeExternal(waLink(mobile, text));
  };

  return (
    <div>
      <PageHead title="WhatsApp Center" sub="Prefilled, professional messages — you always review before sending. Opens WhatsApp with the customer's number and message." />
      <BulkMonthly />
      <div className="grid lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-2">
          <CardHead title="Customers" sub={`${owing.length} with pending balances`} right={<Badge tone={owing.length ? "bad" : "ok"}>{owing.length} owing</Badge>} />
          <div className="px-2 pb-2 max-h-[520px] overflow-y-auto">
            {customers.map(({ c, bal }) => (
              <button key={c.id} onClick={() => pick(c.id)} className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left transition-colors ${sel === c.id ? "bg-pine-100 dark:bg-pine-900/40" : "hover:bg-pine-50 dark:hover:bg-dcard2"}`}>
                <Avatar name={c.name} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold truncate">{c.name}</span>
                  <span className="block text-[11px] text-mute dark:text-dmute num">{c.mobile}</span>
                </span>
                {bal > 0 ? <span className="num font-bold text-[12.5px] text-bad-600 dark:text-red-300">{inr(bal)}</span> : <Badge tone="ok">clear</Badge>}
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHead title="Compose message" sub={sel ? `To: ${db.customers.find((c) => c.id === sel)?.name}` : "Pick a customer on the left"}
            right={
              <div className="flex gap-1.5">
                <button onClick={() => { setTemplate("reminder"); if (sel) pick(sel, "reminder"); }} className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${template === "reminder" ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline"}`}>Reminder</button>
                <button onClick={() => { setTemplate("bill"); if (sel) pick(sel, "bill"); }} className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${template === "bill" ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline"}`}>Full bill</button>
              </div>
            } />
          <div className="px-4 pb-4">
            <textarea className="inp !font-body min-h-[260px] leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} placeholder="The message preview will appear here…" />
            <div className="flex flex-wrap gap-2 mt-3">
              <Btn onClick={() => sel && send(db.customers.find((c) => c.id === sel)!.mobile)} disabled={!sel}><MessageCircle size={14} /> Open in WhatsApp</Btn>
              <Btn variant="outline" onClick={() => { navigator.clipboard?.writeText(text).then(() => toast("Message copied to clipboard", "ok")).catch(() => toast("Could not copy", "bad")); }} disabled={!text}><Copy size={14} /> Copy</Btn>
            </div>
            <div className="mt-5 pt-4 border-t border-line dark:border-dline">
              <p className="lbl">Quick reminders — pending customers</p>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {owing.slice(0, 10).map(({ c, bal }) => (
                  <button type="button" key={c.id} onClick={() => openSafeExternal(waLink(c.mobile, reminderMessage(db.settings, c, bal, monthNow())))}
                    className="text-[11.5px] font-semibold px-2.5 py-1.5 rounded-lg bg-ok-100 text-ok-600 dark:bg-ok-500/15 dark:text-emerald-300 hover:brightness-95 transition-all inline-flex items-center gap-1.5">
                    <MessageCircle size={11} /> {c.name.split(" ")[0]} · {inr(bal)}
                  </button>
                ))}
                {owing.length === 0 && <p className="text-xs text-mute">No pending customers — all accounts are settled.</p>}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ================= EXCEL ================= */
export function ExcelPage() {
  const db = useDb();
  const { importCustomers, importProducts, importMilk, toast } = useApp();
  const [month, setMonth] = useState(monthNow());
  const [impType, setImpType] = useState<"customers" | "products" | "milk">("customers");
  const [parsed, setParsed] = useState<Record<string, unknown>[] | null>(null);
  const [validRows, setValidRows] = useState<any[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [fname, setFname] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (file: File) => {
    try {
      const rows = await importXLSX(file);
      setFname(file.name);
      setParsed(rows);
      setValidRows(null);
      setErrors([]);
      toast(`Read ${rows.length} rows from ${file.name} — validate to continue`, "info");
    } catch (e: any) {
      toast(e.message ?? "Could not read file", "bad");
    }
  };

  const validate = () => {
    if (!parsed) return;
    if (impType === "customers") { const r = validateCustomers(parsed); setErrors(r.errors); setValidRows(r.ok); toast(`${r.ok.length} rows valid, ${r.errors.length} issues`, r.errors.length ? "warn" : "ok"); }
    if (impType === "products") { const r = validateProducts(parsed); setErrors(r.errors); setValidRows(r.ok); toast(`${r.ok.length} rows valid, ${r.errors.length} issues`, r.errors.length ? "warn" : "ok"); }
    if (impType === "milk") { const r = validateMilk(parsed); setErrors(r.errors); setValidRows(r.ok); toast(`${r.ok.length} rows valid, ${r.errors.length} issues`, r.errors.length ? "warn" : "ok"); }
  };
  const run = () => {
    if (!validRows?.length) { toast("Validate the file first", "bad"); return; }
    if (impType === "customers") importCustomers(validRows);
    if (impType === "products") importProducts(validRows);
    if (impType === "milk") importMilk(validRows);
    setParsed(null); setValidRows(null); setErrors([]); setFname("");
  };

  const downloadTemplate = () => {
    if (impType === "customers") exportXLSX("template-customers", [{ name: "Customers", rows: [{ Name: "Customer Name", Mobile: "9800000000", Address: "Address", "Opening Balance": 0, "Default Milk Qty": 1 }] }]);
    if (impType === "products") exportXLSX("template-products", [{ name: "Products", rows: [{ Name: "Ghee (Desi)", Unit: "kg", Price: 650, "Cost Price": 560, Stock: 10, "Min Stock": 3, Category: "Dairy & Eggs" }] }]);
    if (impType === "milk") exportXLSX("template-milk", [{ name: "Milk", rows: [{ Customer: db.customers[0]?.name ?? "Customer Name", Date: todayISO(), Qty: 1 }] }]);
  };

  return (
    <div>
      <PageHead title="Excel Import / Export" sub="Move data in and out of ShopKhata — imports are validated before anything is saved">
        <MonthNav month={month} onChange={setMonth} />
      </PageHead>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHead title="Export to Excel" sub="One-click .xlsx downloads of live data" />
          <div className="px-4 pb-4 grid sm:grid-cols-2 gap-2">
            {[
              ["Customers", () => exportXLSX("customers", [{ name: "Customers", rows: db.customers.map((c) => ({ Code: c.code, Name: c.name, Mobile: c.mobile, Address: c.address, "Opening Balance": c.openingBalance, "Default Milk Qty": c.defaultMilkQty, Active: c.active ? "yes" : "no", "Pending (₹)": customerBalance(db, c.id) })) }])],
              ["Products", () => exportXLSX("products", [{ name: "Products", rows: db.products.map((p) => ({ Name: p.name, Unit: p.unit, "Price (₹)": p.price, "Cost (₹)": p.costPrice, Stock: p.stock, "Min Stock": p.minStock })) }])],
              [`Milk sheet (${monthLabel(month)})`, () => exportXLSX(`milk-${month}`, buildMilkSheets(db, month))],
              ["Monthly bills", () => exportXLSX("bills", [{ name: "Bills", rows: db.bills.map((b) => ({ Customer: db.customers.find((c) => c.id === b.customerId)?.name, Month: b.month, Total: b.total, Paid: b.paymentsAmount, Pending: b.pending, Status: b.status })) }])],
              ["Payments", () => exportXLSX("payments", [{ name: "Payments", rows: db.payments.map((p) => ({ Date: p.date, Customer: db.customers.find((c) => c.id === p.customerId)?.name, Amount: p.amount, Method: p.method, Ref: p.ref })) }])],
              ["Staff & salaries", () => exportXLSX("staff", [{ name: "Workers", rows: db.workers.map((w) => ({ Name: w.name, Role: w.role, "Salary (₹)": w.monthlySalary })) }, { name: "Advances", rows: db.advances.map((a) => ({ Worker: db.workers.find((w) => w.id === a.workerId)?.name, Date: a.date, Amount: a.amount, Reason: a.reason })) }])],
              ["Suppliers", () => exportXLSX("suppliers", [{ name: "Suppliers", rows: db.suppliers.map((s) => ({ Name: s.name, Mobile: s.mobile, Products: s.products })) }])],
              ["Expenses", () => exportXLSX("expenses", [{ name: "Expenses", rows: db.expenses.map((e) => ({ Date: e.date, Category: e.category, Description: e.description, Amount: e.amount, Method: e.method })) }])],
            ].map(([label, fn]) => (
              <button key={label as string} onClick={fn as () => void} className="flex items-center justify-between gap-2 rounded-[10px] border border-line dark:border-dline px-3.5 py-3 text-[13px] font-semibold hover:border-pine-500 hover:bg-pine-50 dark:hover:bg-dcard2 transition-all text-left">
                {label as string} <FileDown size={15} className="text-pine-600 dark:text-pine-300 shrink-0" />
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHead title="Import from Excel" sub="Customers, products or milk entries — expected columns shown below"
            right={<Btn size="xs" variant="outline" onClick={downloadTemplate}><FileDown size={12} /> Template</Btn>} />
          <div className="px-4 pb-4">
            <div className="flex flex-wrap gap-1.5 mb-3">
              {(["customers", "products", "milk"] as const).map((t) => (
                <button key={t} onClick={() => { setImpType(t); setParsed(null); setValidRows(null); setErrors([]); setFname(""); }} className={`px-3 py-1.5 rounded-full text-xs font-semibold border capitalize transition-all ${impType === t ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline hover:border-pine-400"}`}>{t}</button>
              ))}
            </div>
            <p className="text-[11.5px] text-mute dark:text-dmute mb-2">
              {impType === "customers" && "Columns: Name, Mobile, Address, Opening Balance, Default Milk Qty"}
              {impType === "products" && "Columns: Name, Unit, Price, Cost Price, Stock, Min Stock, Category"}
              {impType === "milk" && "Columns: Customer, Date (YYYY-MM-DD), Qty (0.5 / 1 / A)"}
            </p>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            <button onClick={() => fileRef.current?.click()} className="w-full rounded-[12px] border-2 border-dashed border-line dark:border-dline hover:border-pine-500 transition-colors py-8 flex flex-col items-center gap-2 text-mute dark:text-dmute">
              <Upload size={22} className="text-pine-500" />
              <span className="text-[13px] font-semibold text-ink dark:text-dink">{fname || "Choose a .xlsx / .csv file"}</span>
              <span className="text-[11px]">Nothing is saved until you validate & import</span>
            </button>
            {parsed && (
              <div className="mt-3 anim-pop">
                <div className="flex items-center justify-between rounded-[10px] bg-pine-50 dark:bg-pine-900/25 px-3 py-2.5">
                  <span className="text-[13px] font-semibold">{parsed.length} rows read</span>
                  <div className="flex gap-2">
                    <Btn size="xs" variant="outline" onClick={validate}>Validate</Btn>
                    <Btn size="xs" onClick={run}><FileUp size={12} /> Import</Btn>
                  </div>
                </div>
                {errors.length > 0 && (
                  <div className="mt-2 rounded-[10px] bg-bad-100 dark:bg-bad-500/10 px-3 py-2.5 max-h-32 overflow-y-auto">
                    {errors.slice(0, 20).map((e, i) => <p key={i} className="text-[12px] text-bad-600 dark:text-red-300">⚠ {e}</p>)}
                    {errors.length > 20 && <p className="text-[12px] text-bad-600">…and {errors.length - 20} more</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ================= AUDIT ================= */
export function AuditPage() {
  const db = useDb();
  const [q, setQ] = useState("");
  const [action, setAction] = useState("all");
  const [page, setPage] = useState(1);
  const per = 14;
  const rows = useMemo(() =>
    db.audit
      .filter((a) => action === "all" || a.action === action)
      .filter((a) => { const s = q.trim().toLowerCase(); return !s || a.detail.toLowerCase().includes(s) || a.user.toLowerCase().includes(s) || a.entity.includes(s); }),
    [db, q, action]);
  const actions = [...new Set(db.audit.map((a) => a.action))];
  return (
    <div>
      <PageHead title="Audit Logs" sub="Every sensitive change — milk corrections, price changes, payments, salaries, restores — is recorded with who and when" />
      <div className="flex flex-wrap gap-2 items-center mb-3">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} className="w-full sm:w-[260px]" placeholder="Search detail, user, entity…" />
        <select className="inp !w-auto" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
          <option value="all">All actions</option>
          {actions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <Badge tone="pine" className="ml-auto">{db.audit.length} events</Badge>
      </div>
      <TableWrap>
        <table className="tbl">
          <thead><tr><th>When</th><th>User</th><th>Action</th><th>Entity</th><th>Detail</th></tr></thead>
          <tbody>
            {rows.slice((page - 1) * per, page * per).map((a) => (
              <tr key={a.id}>
                <td className="num text-xs whitespace-nowrap">{fmtDateFull(a.at)} <span className="text-mute">{a.at.length > 10 ? a.at.slice(11, 16) : ""}</span></td>
                <td><span className="font-semibold text-[12.5px]">{a.user}</span> <span className="text-[10.5px] text-mute capitalize">({a.role})</span></td>
                <td><Badge tone={a.action === "CREATE" ? "ok" : a.action === "DELETE" || a.action === "REJECT" ? "bad" : a.action === "IMPORT" || a.action === "RESTORE" || a.action === "APPROVE" ? "info" : "warn"}>{a.action}</Badge></td>
                <td className="num text-xs text-mute">{a.entity} <span className="text-pine-600 dark:text-pine-300">#{a.entityId}</span></td>
                <td className="text-[12.5px]">{a.detail}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5}><div className="py-12 text-center text-sm text-mute">No log entries match.</div></td></tr>}
          </tbody>
        </table>
      </TableWrap>
      <Pagination page={page} setPage={setPage} total={rows.length} per={per} />
    </div>
  );
}

/* ================= SETTINGS ================= */
export function SettingsPage() {
  const db = useDb();
  const { saveSettings, addUser, changeUserPassword, toggleUserActive, importBackup, resetDemo, toast, currentUser } = useApp();
  const [s, setS] = useState({ ...db.settings });
  const [u, setU] = useState({ name: "", username: "", password: "", role: "cashier" as Role });
  const [resetOpen, setResetOpen] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<{ id: string; name: string; active: boolean } | null>(null);
  const [pwdTarget, setPwdTarget] = useState<User | null>(null);
  const [pwdForm, setPwdForm] = useState({ current: "", next: "", confirm: "" });
  const restoreRef = useRef<HTMLInputElement>(null);
  const me = currentUser();
  const isOwner = me?.role === "owner";
  const hasLegacyPwd = db.users.some((x) => x.password && !isHashedPassword(x.password));

  useEffect(() => { setS({ ...db.settings }); }, [db.settings]);

  const doBackup = () => {
    downloadText(`shopkhata-backup-${todayISO()}.json`, JSON.stringify(db, null, 1), "application/json");
    useApp.getState().log("EXPORT", "backup", todayISO(), "Manual backup downloaded as JSON");
    toast("Backup downloaded — keep it somewhere safe", "ok");
  };

  return (
    <div>
      <PageHead title="Settings" sub="Shop profile, users, backups and danger zone" />
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHead title="Shop profile" sub="Shown on bills, receipts and WhatsApp messages" />
          <div className="px-4 pb-4 grid sm:grid-cols-2 gap-3.5">
            <Field label="Shop name" className="sm:col-span-2"><input className="inp" value={s.shopName} onChange={(e) => setS({ ...s, shopName: e.target.value })} /></Field>
            <Field label="Owner name"><input className="inp" value={s.ownerName} onChange={(e) => setS({ ...s, ownerName: e.target.value })} /></Field>
            <Field label="Mobile"><input className="inp" value={s.mobile} onChange={(e) => setS({ ...s, mobile: e.target.value })} /></Field>
            <Field label="Address" className="sm:col-span-2"><input className="inp" value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} /></Field>
            <Field label="Opening cash (₹)" hint="Used when no previous day's closing exists"><input type="number" className="inp" value={s.openingCash} onChange={(e) => setS({ ...s, openingCash: +e.target.value || 0 })} /></Field>
            <Field label="Milk procurement cost (₹/L)" hint="Used only for Profit/Loss — never for customer billing"><input type="number" className="inp" value={s.milkCostPerL} onChange={(e) => setS({ ...s, milkCostPerL: +e.target.value || 0 })} /></Field>
            <div className="sm:col-span-2 flex justify-end"><Btn onClick={() => saveSettings(s)}><Save size={14} /> Save settings</Btn></div>
          </div>
        </Card>

        <div className="space-y-4">
          <CloudCard />
          <Card>
            <CardHead title="Backups" sub="Data is also saved on this device after every change" />
            <div className="px-4 pb-4 flex flex-wrap gap-2">
              <Btn onClick={doBackup}><Database size={14} /> Backup now</Btn>
              <input ref={restoreRef} type="file" accept=".json" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0]; if (!file) return;
                file.text().then((txt) => { const err = importBackup(txt); if (err) toast(err, "bad"); });
                e.target.value = "";
              }} />
              <Btn variant="outline" onClick={() => restoreRef.current?.click()}><Upload size={14} /> Restore backup</Btn>
              <Btn variant="danger" onClick={() => setResetOpen(true)}><RotateCcw size={14} /> Reset shop data</Btn>
            </div>
            <p className="px-4 pb-4 -mt-2 text-[11.5px] text-mute leading-relaxed">Cloud sync stores a private copy of everything in your Supabase project. Keep downloading a backup file now and then as well.</p>
          </Card>

          {isOwner && (
            <Card>
              <CardHead title="User accounts" sub="Only the owner can create logins & reset passwords (stored salted PBKDF2-hashed)" right={<Badge tone="pine"><ShieldCheck size={11} /> owner only</Badge>} />
              {hasLegacyPwd && (
                <div className="mx-4 mb-2 rounded-[10px] bg-warn-100 dark:bg-warn-500/15 text-warn-600 dark:text-amber-300 text-[11.5px] px-3 py-2 font-medium">
                  Some older accounts still have legacy unhashed passwords. Change their passwords below or ask them to sign in once to auto-upgrade.
                </div>
              )}
              <div className="px-4 pb-2 space-y-1">
                {db.users.map((x) => (
                  <div key={x.id} className="flex items-center gap-2 py-1.5">
                    <Avatar name={x.name} size={28} />
                    <span className={`text-[13px] font-semibold flex-1 truncate ${!x.active ? "line-through text-mute" : ""}`}>{x.name}</span>
                    <span className="num text-[11.5px] text-mute">{x.username}</span>
                    <Badge tone={x.role === "owner" ? "cream" : x.role === "manager" ? "pine" : "neutral"}>{x.role}</Badge>
                    <button
                      onClick={() => { setPwdTarget(x); setPwdForm({ current: "", next: "", confirm: "" }); }}
                      title="Change password"
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md border border-line dark:border-dline text-pine-700 dark:text-pine-300 hover:bg-pine-50 dark:hover:bg-dcard2 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <KeyRound size={11} /> Password
                    </button>
                    {x.role !== "owner" && (
                      <button
                        onClick={() => setToggleTarget({ id: x.id, name: x.name, active: x.active })}
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${x.active ? "border-line dark:border-dline text-mute hover:text-bad-600" : "border-ok-500/30 text-ok-600"}`}
                      >
                        {x.active ? "Disable" : "Enable"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="px-4 pb-4 pt-2 border-t border-line dark:border-dline">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                  <input className="inp" placeholder="Full name" value={u.name} onChange={(e) => setU({ ...u, name: e.target.value })} />
                  <input className="inp" placeholder="Username" value={u.username} onChange={(e) => setU({ ...u, username: e.target.value })} />
                  <input type="password" className="inp" placeholder="Password (min 6)" value={u.password} onChange={(e) => setU({ ...u, password: e.target.value })} />
                  <select className="inp" value={u.role} onChange={(e) => setU({ ...u, role: e.target.value as Role })}>
                    <option value="manager">Manager</option><option value="cashier">Cashier</option><option value="milkstaff">Milk / Data entry</option>
                  </select>
                </div>
                <div className="flex justify-end mt-3">
                  <Btn size="sm" onClick={async () => { const err = await addUser(u); if (err) toast(err, "bad"); else setU({ name: "", username: "", password: "", role: "cashier" }); }}><UserPlus size={13} /> Create account</Btn>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
      <Modal
        open={!!pwdTarget}
        onClose={() => setPwdTarget(null)}
        title={`Change password — ${pwdTarget?.name}`}
        sub={`Username: ${pwdTarget?.username}`}
      >
        <div className="space-y-3">
          {pwdTarget?.id === me?.id && pwdTarget?.password && (
            <Field label="Current password">
              <input type="password" className="inp" value={pwdForm.current} onChange={(e) => setPwdForm({ ...pwdForm, current: e.target.value })} autoFocus />
            </Field>
          )}
          <Field label="New password (min 6 characters)">
            <input type="password" className="inp" value={pwdForm.next} onChange={(e) => setPwdForm({ ...pwdForm, next: e.target.value })} autoFocus={pwdTarget?.id !== me?.id} />
          </Field>
          <Field label="Confirm new password">
            <input type="password" className="inp" value={pwdForm.confirm} onChange={(e) => setPwdForm({ ...pwdForm, confirm: e.target.value })} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <Btn variant="outline" onClick={() => setPwdTarget(null)}>Cancel</Btn>
          <Btn onClick={async () => {
            if (!pwdTarget) return;
            if (pwdForm.next !== pwdForm.confirm) { toast("Passwords do not match", "bad"); return; }
            const err = await changeUserPassword(pwdTarget.id, pwdForm.next, pwdForm.current);
            if (err) toast(err, "bad");
            else setPwdTarget(null);
          }}>Update password</Btn>
        </div>
      </Modal>
      <Confirm open={resetOpen} onClose={() => setResetOpen(false)} danger yesLabel="Yes, clear everything"
        title="Reset all shop data?"
        sub="Are you sure you are doing this right? All current records (customers, milk entries, sales, payments, staff, suppliers, expenses and bills) will be cleared to start fresh."
        onYes={resetDemo} />
      <Confirm open={!!toggleTarget} onClose={() => setToggleTarget(null)} danger={toggleTarget?.active}
        yesLabel={toggleTarget?.active ? "Yes, disable login" : "Yes, enable login"}
        title={`${toggleTarget?.active ? "Disable" : "Enable"} staff account for ${toggleTarget?.name}?`}
        sub={toggleTarget?.active ? "Are you sure? This staff member won't be able to sign in until re-enabled." : "Are you sure you want to re-enable sign-in for this staff member?"}
        onYes={() => toggleTarget && toggleUserActive(toggleTarget.id)} />
    </div>
  );
}
