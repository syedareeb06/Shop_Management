import { useMemo, useState } from "react";
import { Plus, MessageCircle, Ban, Check, ChevronUp, ChevronDown, UserRound, ShieldCheck, ArrowUpRight, KeyRound, Pencil } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, Badge, StatusBadge, Modal, Field, SearchBox, TableWrap, Tabs, Avatar, Pagination, EmptyState, Confirm } from "../components/ui";
import { inr, fmtDateFull, waLink, reminderMessage, fmtDate } from "../lib/format";
import { customerBalance, monthSummary, monthNow } from "../lib/calc";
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

function ApproveModal({ reqId, onClose }: { reqId: string; onClose: () => void }) {
  const db = useDb();
  const decide = useApp((s) => s.decideRequest);
  const req = db.accessRequests.find((r) => r.id === reqId)!;
  const [custId, setCustId] = useState(() => db.customers.find((c) => c.mobile === req.mobile || c.name.toLowerCase() === req.name.toLowerCase())?.id ?? "");
  const [pwd, setPwd] = useState("");
  return (
    <Modal open onClose={onClose} title={`Approve ${req.name}`} sub={`${req.mobile} · requested ${fmtDateFull(req.requestedAt)}`}>
      <div className="rounded-[10px] bg-info-100 dark:bg-info-500/15 text-info-600 dark:text-sky-300 text-xs px-3 py-2.5 flex gap-2">
        <ShieldCheck size={15} className="shrink-0 mt-0.5" />
        Verify this person in your records first. Linking the wrong customer will expose someone else's billing data.
      </div>
      <div className="space-y-3.5 mt-4">
        <Field label="Link to customer record">
          <select className="inp" value={custId} onChange={(e) => setCustId(e.target.value)}>
            <option value="">— select the matching customer —</option>
            {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.code} · {c.mobile}</option>)}
          </select>
        </Field>
        <Field label="Temporary password" hint={`Leave blank to use ${req.mobile.slice(-4)}123 — the customer can change it later`}>
          <input className="inp" value={pwd} onChange={(e) => setPwd(e.target.value)} placeholder="Min 6 characters" />
        </Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => {
          if (!custId) { useApp.getState().toast("Select the customer record to link", "bad"); return; }
          decide(reqId, true, custId, pwd || undefined);
          onClose();
        }}><Check size={14} /> Approve & enable login</Btn>
      </div>
    </Modal>
  );
}

export default function Customers() {
  const db = useDb();
  const { nav, params, toggleCustomer, resetAccess, decideRequest, canDo, toast } = useApp();
  const [tab, setTab] = useState(params.tab === "requests" ? "requests" : "all");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive" | "owing">("all");
  const [sort, setSort] = useState<{ k: "name" | "balance" | "code"; dir: 1 | -1 }>({ k: "name", dir: 1 });
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ open: boolean; editing?: Customer }>({ open: false });
  const [approving, setApproving] = useState<string | null>(null);
  const [deact, setDeact] = useState<Customer | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Customer | null>(null);
  const [rejectReq, setRejectReq] = useState<{ id: string; name: string } | null>(null);
  const per = 9;

  const rows = useMemo(() => {
    let list = db.customers.map((c) => ({ c, balance: customerBalance(db, c.id), month: monthSummary(db, c.id, monthNow()) }));
    if (tab === "all") {
      const s = q.trim().toLowerCase();
      if (s) list = list.filter(({ c }) => c.name.toLowerCase().includes(s) || c.mobile.includes(s) || c.code.toLowerCase().includes(s));
      if (status === "active") list = list.filter(({ c }) => c.active);
      if (status === "inactive") list = list.filter(({ c }) => !c.active);
      if (status === "owing") list = list.filter(({ balance }) => balance > 0);
      list.sort((a, b) => (sort.k === "name" ? a.c.name.localeCompare(b.c.name) : sort.k === "balance" ? a.balance - b.balance : a.c.code.localeCompare(b.c.code)) * sort.dir);
    }
    return list;
  }, [db, q, status, sort, tab]);

  const paged = rows.slice((page - 1) * per, page * per);
  const totalDue = rows.reduce((s, r) => s + Math.max(0, r.balance), 0);
  const requests = db.accessRequests.filter((r) => r.status === "pending");
  const history = db.accessRequests.filter((r) => r.status !== "pending");
  const manage = canDo("customers.manage");

  return (
    <div>
      <PageHead title="Customers" sub={`${db.customers.length} in the khata · ${inr(totalDue)} outstanding across filtered list`}>
        {manage && <Btn onClick={() => setForm({ open: true })}><Plus size={15} /> Add customer</Btn>}
      </PageHead>

      <Tabs active={tab} onChange={(t) => { setTab(t); setPage(1); }} tabs={[
        { id: "all", label: "All Customers", icon: UserRound },
        { id: "requests", label: "Access Requests", icon: ShieldCheck, badge: requests.length },
      ]} />

      {tab === "all" && (
        <>
          <div className="flex flex-wrap gap-2 mt-4 items-center">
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
                      <div className="flex items-center gap-1">
                        <StatusBadge status={c.active ? "active" : "inactive"} />
                        {c.loginEnabled && <Badge tone="info">portal</Badge>}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button title="Open WhatsApp" onClick={() => balance > 0 ? window.open(waLink(c.mobile, reminderMessage(db.settings, c, balance, monthNow())), "_blank") : toast(`${c.name} has no pending balance`, "info")}
                          className="p-1.5 rounded-lg text-ok-600 hover:bg-ok-100 dark:hover:bg-ok-500/15 transition-colors"><MessageCircle size={15} /></button>
                        {manage && c.loginEnabled && (
                          <button title="Reset portal access" onClick={() => setRevokeTarget(c)} className="p-1.5 rounded-lg text-info-600 hover:bg-info-100 dark:hover:bg-info-500/15 transition-colors"><KeyRound size={15} /></button>
                        )}
                        {manage && (
                          <button title="Edit customer" onClick={() => setForm({ open: true, editing: c })}
                            className="p-1.5 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40 transition-colors">
                            <Pencil size={15} />
                          </button>
                        )}
                        {manage && (
                          <button title={c.active ? "Deactivate" : "Activate"} onClick={() => setDeact(c)}
                            className={`p-1.5 rounded-lg transition-colors ${c.active ? "text-bad-500 hover:bg-bad-100 dark:hover:bg-bad-500/15" : "text-ok-600 hover:bg-ok-100 dark:hover:bg-ok-500/15"}`}>
                            <Ban size={15} />
                          </button>
                        )}
                        <button title="Open profile" onClick={() => nav("customer", { id: c.id })} className="p-1.5 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40 transition-colors"><ArrowUpRight size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {paged.length === 0 && <tr><td colSpan={7}><EmptyState title="No customers match" sub="Try a different search or filter, or add a new customer." /></td></tr>}
              </tbody>
            </table>
          </TableWrap>
          <Pagination page={page} setPage={setPage} total={rows.length} per={per} />
        </>
      )}

      {tab === "requests" && (
        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <Card>
            <div className="px-4 pt-4 pb-2 flex items-center justify-between">
              <h3 className="font-display font-semibold text-[15px]">Pending approval</h3>
              <Badge tone={requests.length ? "bad" : "ok"}>{requests.length}</Badge>
            </div>
            {requests.length === 0 && <EmptyState title="No pending requests" sub="When customers request portal access from the login screen, they appear here for verification." icon={ShieldCheck} />}
            <div className="px-2 pb-2">
              {requests.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors">
                  <Avatar name={r.name} size={36} tone="cream" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[13.5px]">{r.name}</p>
                    <p className="text-[11.5px] text-mute dark:text-dmute num">{r.mobile} · {fmtDateFull(r.requestedAt)}</p>
                  </div>
                  {manage ? (
                    <div className="flex gap-1.5">
                      <Btn size="xs" onClick={() => setApproving(r.id)}><Check size={12} /> Approve</Btn>
                      <Btn size="xs" variant="outline" onClick={() => setRejectReq({ id: r.id, name: r.name })}>Reject</Btn>
                    </div>
                  ) : <Badge tone="warn">Owner only</Badge>}
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <div className="px-4 pt-4 pb-2"><h3 className="font-display font-semibold text-[15px]">Decision history</h3></div>
            <div className="px-2 pb-2">
              {history.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Avatar name={r.name} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[13px] truncate">{r.name}</p>
                    <p className="text-[11px] text-mute dark:text-dmute">{r.linkedCustomerId ? db.customers.find((c) => c.id === r.linkedCustomerId)?.name : r.mobile}</p>
                  </div>
                  <StatusBadge status={r.status} />
                  <span className="text-[11px] text-mute dark:text-dmute num">{fmtDate(r.decidedAt ?? r.requestedAt)}</span>
                </div>
              ))}
              {history.length === 0 && <p className="text-xs text-mute dark:text-dmute px-3 pb-3">Nothing yet.</p>}
            </div>
          </Card>
        </div>
      )}

      {form.open && <CustomerForm open onClose={() => setForm({ open: false })} editing={form.editing} />}
      {approving && <ApproveModal reqId={approving} onClose={() => setApproving(null)} />}
      <Confirm open={!!deact} onClose={() => setDeact(null)} danger={deact?.active} yesLabel={deact?.active ? "Yes, deactivate profile" : "Yes, activate profile"}
        title={deact?.active ? `Deactivate ${deact?.name}?` : `Re-activate ${deact?.name}?`}
        sub={deact?.active
          ? "Are you sure you are doing this right? They will no longer appear in daily entry lists, while milk records, purchases, payments and bills stay preserved."
          : "Are you sure you want to restore this customer to active daily lists?"}
        onYes={() => deact && toggleCustomer(deact.id)} />
      <Confirm open={!!revokeTarget} onClose={() => setRevokeTarget(null)} danger yesLabel="Yes, revoke access"
        title={`Revoke portal access for ${revokeTarget?.name}?`}
        sub="Are you sure? This customer will no longer be able to log into the customer portal until re-approved."
        onYes={() => revokeTarget && resetAccess(revokeTarget.id)} />
      <Confirm open={!!rejectReq} onClose={() => setRejectReq(null)} danger yesLabel="Yes, reject request"
        title={`Reject portal request from ${rejectReq?.name}?`}
        sub="Are you sure you want to reject this access request?"
        onYes={() => rejectReq && decideRequest(rejectReq.id, false)} />
    </div>
  );
}
