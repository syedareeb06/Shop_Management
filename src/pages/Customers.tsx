import { useMemo, useState } from "react";
import { Plus, MessageCircle, Ban, ChevronUp, ChevronDown, ArrowUpRight, Pencil } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Badge, StatusBadge, Modal, Field, SearchBox, TableWrap, Avatar, Pagination, EmptyState, Confirm } from "../components/ui";
import { inr, waLink, reminderMessage } from "../lib/format";
import { customerBalance, monthSummary, monthNow } from "../lib/calc";
import { openSafeExternal } from "../lib/sanitize";
import type { Customer } from "../lib/types";

function CustomerForm({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: Customer }) {
  const save = useApp((s) => s.saveCustomer);
  const [f, setF] = useState(() => ({
    name: editing?.name ?? "", mobile: editing?.mobile ?? "", address: editing?.address ?? "",
    openingBalance: editing?.openingBalance ?? 0, defaultMilkQty: editing?.defaultMilkQty ?? 1, notes: editing?.notes ?? "",
  }));
  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit ${editing.name}` : "Add new customer"} sub={editing ? editing.code : "A customer code will be assigned automatically"}>
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Full name" className="sm:col-span-2"><input className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Customer full name" autoFocus /></Field>
        <Field label="Mobile number"><input className="inp" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="10-digit mobile" /></Field>
        <Field label="Address"><input className="inp" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="Opening balance (₹)" hint="Carried over from the old paper khata"><input type="number" className="inp" value={f.openingBalance} onChange={(e) => setF({ ...f, openingBalance: +e.target.value || 0 })} /></Field>
        <Field label="Default milk (L/day)" hint="Used by the recurring milk plan"><input type="number" step="0.25" min="0" className="inp" value={f.defaultMilkQty} onChange={(e) => setF({ ...f, defaultMilkQty: +e.target.value || 0 })} /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea className="inp" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => {
          if (f.name.trim().length < 3) { useApp.getState().toast("Enter the customer's full name", "bad"); return; }
          if (f.mobile.length !== 10) { useApp.getState().toast("Mobile must be 10 digits", "bad"); return; }
          if (save(f, editing?.id)) onClose();
        }}>{editing ? "Save changes" : "Add customer"}</Btn>
      </div>
    </Modal>
  );
}

export default function Customers() {
  const db = useDb();
  const { nav, toggleCustomer, canDo, toast } = useApp();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive" | "owing">("all");
  const [sort, setSort] = useState<{ k: "name" | "balance" | "code"; dir: 1 | -1 }>({ k: "name", dir: 1 });
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ open: boolean; editing?: Customer }>({ open: false });
  const [deact, setDeact] = useState<Customer | null>(null);
  const per = 9;

  const rows = useMemo(() => {
    let list = db.customers.map((c) => ({ c, balance: customerBalance(db, c.id), month: monthSummary(db, c.id, monthNow()) }));
    const s = q.trim().toLowerCase();
    if (s) list = list.filter(({ c }) => c.name.toLowerCase().includes(s) || c.mobile.includes(s) || c.code.toLowerCase().includes(s));
    if (status === "active") list = list.filter(({ c }) => c.active);
    if (status === "inactive") list = list.filter(({ c }) => !c.active);
    if (status === "owing") list = list.filter(({ balance }) => balance > 0);
    list.sort((a, b) => (sort.k === "name" ? a.c.name.localeCompare(b.c.name) : sort.k === "balance" ? a.balance - b.balance : a.c.code.localeCompare(b.c.code)) * sort.dir);
    return list;
  }, [db, q, status, sort]);

  const paged = rows.slice((page - 1) * per, page * per);
  const totalDue = rows.reduce((s, r) => s + Math.max(0, r.balance), 0);
  const manage = canDo("customers.manage");

  return (
    <div>
      <PageHead title="Customers" sub={`${db.customers.length} in the khata · ${inr(totalDue)} outstanding across filtered list`}>
        {manage && <Btn onClick={() => setForm({ open: true })}><Plus size={15} /> Add customer</Btn>}
      </PageHead>

      <div className="flex flex-wrap gap-2 mt-2 items-center">
            <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, mobile, code…" className="w-full sm:w-[260px]" />
            {(["all", "active", "inactive", "owing"] as const).map((s) => (
              <button key={s} onClick={() => { setStatus(s); setPage(1); }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${status === s ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline text-inksoft dark:text-dmute hover:border-pine-400"}`}>
                {s === "owing" ? "Owing money" : s[0].toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>

          <TableWrap className="mt-3">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="cursor-pointer select-none" onClick={() => setSort((s) => ({ k: "code", dir: s.k === "code" ? (s.dir === 1 ? -1 : 1) : 1 }))}>
                    <span className="inline-flex items-center gap-1">Code {sort.k === "code" && (sort.dir === 1 ? <ChevronUp size={11} /> : <ChevronDown size={11} />)}</span>
                  </th>
                  <th className="cursor-pointer select-none" onClick={() => setSort((s) => ({ k: "name", dir: s.k === "name" ? (s.dir === 1 ? -1 : 1) : 1 }))}>
                    <span className="inline-flex items-center gap-1">Customer {sort.k === "name" && (sort.dir === 1 ? <ChevronUp size={11} /> : <ChevronDown size={11} />)}</span>
                  </th>
                  <th className="hidden md:table-cell">Mobile</th>
                  <th className="hidden lg:table-cell">Milk plan</th>
                  <th className="text-right cursor-pointer select-none" onClick={() => setSort((s) => ({ k: "balance", dir: s.k === "balance" ? (s.dir === 1 ? -1 : 1) : -1 }))}>
                    <span className="inline-flex items-center gap-1">Pending {sort.k === "balance" && (sort.dir === 1 ? <ChevronUp size={11} /> : <ChevronDown size={11} />)}</span>
                  </th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map(({ c, balance, month }) => (
                  <tr key={c.id}>
                    <td className="num text-xs text-mute dark:text-dmute">{c.code}</td>
                    <td>
                      <button onClick={() => nav("customer", { id: c.id })} className="flex items-center gap-2.5 group">
                        <Avatar name={c.name} size={30} />
                        <span className="text-left">
                          <span className="block font-semibold text-[13.5px] group-hover:text-pine-600 dark:group-hover:text-pine-300 transition-colors">{c.name}</span>
                          <span className="block text-[11px] text-mute dark:text-dmute">{month.milkLitres} L milk · {inr(month.chargesTotal)} this month</span>
                        </span>
                      </button>
                    </td>
                    <td className="num hidden md:table-cell text-[13px]">{c.mobile}</td>
                    <td className="hidden lg:table-cell">{c.defaultMilkQty > 0 ? <Badge tone="cream">{c.defaultMilkQty} L/day</Badge> : <span className="text-xs text-mute">—</span>}</td>
                    <td className="text-right">
                      <span className={`num font-bold text-[13.5px] ${balance > 0 ? "text-bad-600 dark:text-red-300" : balance < 0 ? "text-ok-600" : "text-mute"}`}>{inr(balance)}</span>
                    </td>
                    <td>
                      <StatusBadge status={c.active ? "active" : "inactive"} />
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" aria-label={`Send WhatsApp reminder to ${c.name}`} title="Open WhatsApp" onClick={() => balance > 0 ? openSafeExternal(waLink(c.mobile, reminderMessage(db.settings, c, balance, monthNow()))) : toast(`${c.name} has no pending balance`, "info")}
                          className="p-2 rounded-lg text-ok-600 hover:bg-ok-100 dark:hover:bg-ok-500/15 transition-colors cursor-pointer"><MessageCircle size={15} /></button>
                        {manage && (
                          <button type="button" aria-label={`Edit ${c.name}`} title="Edit customer" onClick={() => setForm({ open: true, editing: c })}
                            className="p-2 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40 transition-colors cursor-pointer">
                            <Pencil size={15} />
                          </button>
                        )}
                        {manage && (
                          <button type="button" aria-label={c.active ? `Deactivate ${c.name}` : `Activate ${c.name}`} title={c.active ? "Deactivate" : "Activate"} onClick={() => setDeact(c)}
                            className={`p-2 rounded-lg transition-colors cursor-pointer ${c.active ? "text-bad-500 hover:bg-bad-100 dark:hover:bg-bad-500/15" : "text-ok-600 hover:bg-ok-100 dark:hover:bg-ok-500/15"}`}>
                            <Ban size={15} />
                          </button>
                        )}
                        <button type="button" aria-label={`Open profile for ${c.name}`} title="Open profile" onClick={() => nav("customer", { id: c.id })} className="p-2 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40 transition-colors cursor-pointer"><ArrowUpRight size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {paged.length === 0 && <tr><td colSpan={7}><EmptyState title="No customers match" sub="Try a different search or filter, or add a new customer." /></td></tr>}
              </tbody>
            </table>
          </TableWrap>
          <Pagination page={page} setPage={setPage} total={rows.length} per={per} />

      {form.open && <CustomerForm open onClose={() => setForm({ open: false })} editing={form.editing} />}
      <Confirm open={!!deact} onClose={() => setDeact(null)} danger={deact?.active} yesLabel={deact?.active ? "Yes, deactivate profile" : "Yes, activate profile"}
        title={deact?.active ? `Deactivate ${deact?.name}?` : `Re-activate ${deact?.name}?`}
        sub={deact?.active
          ? "Are you sure you are doing this right? They will no longer appear in daily entry lists, while milk records, purchases, payments and bills stay preserved."
          : "Are you sure you want to restore this customer to active daily lists?"}
        onYes={() => deact && toggleCustomer(deact.id)} />
    </div>
  );
}
