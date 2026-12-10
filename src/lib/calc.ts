import type {
  DB, MilkRate, MilkEntry, Bill, MonthSummary, LedgerRow, SalaryStatus, DayCash, Worker, Customer,
} from "./types";

/* ---------------- date helpers ---------------- */
export const pad = (n: number) => String(n).padStart(2, "0");
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const monthNow = () => todayISO().slice(0, 7);
export const firstOfMonth = (m: string) => `${m}-01`;
export const daysInMonth = (m: string) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
export const endOfMonth = (m: string) => `${m}-${pad(daysInMonth(m))}`;
export const monthOf = (dateISO: string) => dateISO.slice(0, 7);
export const addMonths = (m: string, delta: number) => {
  const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const shiftDate = (dateISO: string, delta: number) => {
  const d = new Date(dateISO + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const weekday = (dateISO: string) => new Date(dateISO + "T00:00:00").getDay();
export const inRange = (d: string, from?: string, to?: string) =>
  (!from || d >= from) && (!to || d <= to);

/* ---------------- milk rates (historical protection) ---------------- */
/** Applicable rate for a date: customer-specific range first, then shop default. */
export function rateForDate(rates: MilkRate[], dateISO: string, customerId?: string): number | null {
  const pick = (list: MilkRate[]) =>
    list
      .filter((r) => r.startDate <= dateISO && (!r.endDate || dateISO <= r.endDate))
      .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const specific = customerId ? pick(rates.filter((r) => r.customerId === customerId)) : undefined;
  const general = pick(rates.filter((r) => !r.customerId));
  const r = specific ?? general;
  return r ? r.rate : null;
}

export function milkForMonth(entries: MilkEntry[], rates: MilkRate[], customerId: string, month: string) {
  const days: { date: string; qty: number; rate: number; amount: number }[] = [];
  let litres = 0, amount = 0, absents = 0;
  for (const e of entries) {
    if (e.customerId !== customerId || monthOf(e.date) !== month) continue;
    if (e.absent) { absents++; continue; }
    litres += e.qty; amount += e.amount;
    days.push({ date: e.date, qty: e.qty, rate: e.rate, amount: e.amount });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { litres: round2(litres), amount: round2(amount), absents, days };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

/* ---------------- customer money ---------------- */
const debitsBefore = (db: DB, customerId: string, to?: string) => {
  let v = 0;
  for (const e of db.milkEntries) if (e.customerId === customerId && !e.absent && inRange(e.date, undefined, to)) v += e.amount;
  for (const p of db.purchases) if (p.customerId === customerId && inRange(p.date, undefined, to)) v += p.amount;
  for (const o of db.otherCharges) if (o.customerId === customerId && inRange(o.date, undefined, to)) v += o.amount;
  return v;
};
const creditsBefore = (db: DB, customerId: string, to?: string) => {
  let v = 0;
  for (const p of db.payments) if (p.customerId === customerId && inRange(p.date, undefined, to)) v += p.amount;
  return v;
};
/** Previous balance + Milk + Purchases + Other charges − Payments = current pending. */
export function customerBalance(db: DB, customerId: string, upTo?: string): number {
  const c = db.customers.find((x) => x.id === customerId);
  return round2((c?.openingBalance ?? 0) + debitsBefore(db, customerId, upTo) - creditsBefore(db, customerId, upTo));
}

export function monthSummary(db: DB, customerId: string, month: string): MonthSummary {
  const prevMonth = addMonths(month, -1);
  const previousBalance = customerBalance(db, customerId, endOfMonth(prevMonth));
  const milk = milkForMonth(db.milkEntries, db.milkRates, customerId, month);
  let purchasesAmount = 0, othersAmount = 0, paymentsAmount = 0;
  for (const p of db.purchases) if (p.customerId === customerId && monthOf(p.date) === month) purchasesAmount += p.amount;
  for (const o of db.otherCharges) if (o.customerId === customerId && monthOf(o.date) === month) othersAmount += o.amount;
  for (const p of db.payments) if (p.customerId === customerId && monthOf(p.date) === month) paymentsAmount += p.amount;
  const chargesTotal = round2(milk.amount + purchasesAmount + othersAmount);
  const total = round2(previousBalance + chargesTotal);
  const pending = round2(total - paymentsAmount);
  return {
    month, milkLitres: milk.litres, milkAmount: milk.amount, milkEntries: milk.days.length,
    absentDays: milk.absents, purchasesAmount: round2(purchasesAmount), othersAmount: round2(othersAmount),
    chargesTotal, paymentsAmount: round2(paymentsAmount), previousBalance, total, pending,
  };
}

export function customerLedger(db: DB, customerId: string, from?: string, to?: string): LedgerRow[] {
  const c = db.customers.find((x) => x.id === customerId);
  const opening = customerBalance(db, customerId, from ? shiftDate(from, -1) : undefined);
  const rows: LedgerRow[] = [
    { date: from ?? (c?.createdAt.slice(0, 10) ?? ""), type: "opening", description: from ? "Opening balance" : "Carried-forward opening balance", debit: opening > 0 ? opening : 0, credit: opening < 0 ? -opening : 0, balance: opening },
  ];
  type Ev = { date: string; type: LedgerRow["type"]; desc: string; debit: number; credit: number };
  const evs: Ev[] = [];
  for (const e of db.milkEntries)
    if (e.customerId === customerId && !e.absent && inRange(e.date, from, to))
      evs.push({ date: e.date, type: "milk", desc: `Milk ${e.qty} L × ₹${e.rate}`, debit: e.amount, credit: 0 });
  for (const p of db.purchases)
    if (p.customerId === customerId && inRange(p.date, from, to))
      evs.push({ date: p.date, type: "purchase", desc: `${p.productName} — ${p.qty} ${p.unit} × ₹${p.unitPrice}`, debit: p.amount, credit: 0 });
  for (const o of db.otherCharges)
    if (o.customerId === customerId && inRange(o.date, from, to))
      evs.push({ date: o.date, type: "charge", desc: o.description, debit: o.amount, credit: 0 });
  for (const p of db.payments)
    if (p.customerId === customerId && inRange(p.date, from, to))
      evs.push({ date: p.date, type: "payment", desc: `Payment (${p.method.toUpperCase()}${p.ref ? " · " + p.ref : ""})`, debit: 0, credit: p.amount });
  evs.sort((a, b) => a.date.localeCompare(b.date));
  let bal = opening;
  for (const ev of evs) {
    bal = round2(bal + ev.debit - ev.credit);
    rows.push({ date: ev.date, type: ev.type, description: ev.desc, debit: ev.debit, credit: ev.credit, balance: bal });
  }
  return rows;
}

/* ---------------- bills ---------------- */
export function buildBill(db: DB, customerId: string, month: string): Bill {
  const s = monthSummary(db, customerId, month);
  const milk = milkForMonth(db.milkEntries, db.milkRates, customerId, month);
  const purchases = db.purchases
    .filter((p) => p.customerId === customerId && monthOf(p.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => ({ name: p.productName, qty: p.qty, unit: p.unit, unitPrice: p.unitPrice, amount: p.amount }));
  const others = db.otherCharges
    .filter((o) => o.customerId === customerId && monthOf(o.date) === month)
    .map((o) => ({ description: o.description, amount: o.amount }));
  const payments = db.payments
    .filter((p) => p.customerId === customerId && monthOf(p.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => ({ date: p.date, amount: p.amount, method: p.method }));
  return {
    id: `bill-${customerId}-${month}`,
    customerId, month, generatedAt: todayISO(),
    milkLitres: milk.litres, milkAmount: milk.amount, milkDays: milk.days, absentDays: milk.absents,
    purchases, purchasesAmount: s.purchasesAmount, others, othersAmount: s.othersAmount,
    previousBalance: s.previousBalance, payments, paymentsAmount: s.paymentsAmount,
    total: s.total, pending: s.pending,
    status: s.pending <= 0 ? "paid" : s.paymentsAmount > 0 ? "partial" : "pending",
  };
}
/** Live status of a stored bill: payments from its month onward reduce it. */
export function billLive(db: DB, b: Bill) {
  const paid = db.payments
    .filter((p) => p.customerId === b.customerId && p.date >= firstOfMonth(b.month))
    .reduce((s, p) => s + p.amount, 0);
  const remaining = round2(b.total - paid);
  return { paid, remaining, status: (remaining <= 0 ? "paid" : paid > 0 ? "partial" : "pending") as Bill["status"] };
}

/* ---------------- staff ---------------- */
export function salaryStatus(db: DB, workerId: string, month: string): SalaryStatus {
  const w = db.workers.find((x) => x.id === workerId)!;
  const advances = db.advances.filter((a) => a.workerId === workerId && monthOf(a.date) === month).reduce((s, a) => s + a.amount, 0);
  const payable = Math.max(0, w.monthlySalary - advances);
  const paid = db.salaryPayments.filter((p) => p.workerId === workerId && p.month === month).reduce((s, p) => s + p.amount, 0);
  const remaining = round2(payable - paid);
  return { workerId, month, salary: w.monthlySalary, advances, payable, paid, remaining, status: remaining <= 0 ? "paid" : paid > 0 ? "partial" : "pending" };
}

/* ---------------- cash book ---------------- */
export function dayCash(db: DB, date: string): DayCash {
  const prev = db.closings.filter((c) => c.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
  const opening = prev ? prev.actual : db.settings.openingCash;
  let cashIn = 0, upiIn = 0, bankIn = 0, cashOut = 0;
  for (const p of db.payments) if (p.date === date) { if (p.method === "cash") cashIn += p.amount; else if (p.method === "upi") upiIn += p.amount; else if (p.method === "bank") bankIn += p.amount; }
  for (const e of db.expenses) if (e.date === date && e.method === "cash") cashOut += e.amount;
  for (const a of db.advances) if (a.date === date && a.method === "cash") cashOut += a.amount;
  for (const s of db.supplierPayments) if (s.date === date && s.method === "cash") cashOut += s.amount;
  for (const r of db.milkReceipts ?? []) if (r.date === date && r.method === "cash") cashOut += r.paid;
  let manualCash = 0, manualOnline = 0;
  for (const m of db.dailySales ?? []) if (m.date === date) { manualCash += m.cash; manualOnline += m.online; }
  cashIn += manualCash; upiIn += manualOnline;
  const closing = db.closings.find((c) => c.date === date);
  return { date, opening, cashIn: round2(cashIn), upiIn: round2(upiIn), bankIn: round2(bankIn), cashOut: round2(cashOut), expected: round2(opening + cashIn - cashOut), manualCash: round2(manualCash), manualOnline: round2(manualOnline), closing };
}

/* ---------------- sales / KPIs ---------------- */
export function salesOn(db: DB, date: string) {
  let milk = 0, products = 0, others = 0;
  for (const e of db.milkEntries) if (e.date === date && !e.absent) milk += e.amount;
  for (const p of db.purchases) if (p.date === date) products += p.amount;
  for (const o of db.otherCharges) if (o.date === date) others += o.amount;
  return { milk: round2(milk), products: round2(products), others: round2(others), total: round2(milk + products + others) };
}
export function salesSeries(db: DB, days: number) {
  const t = todayISO();
  const out: { date: string; label: string; sales: number; payments: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = shiftDate(t, -i);
    let pay = 0;
    for (const p of db.payments) if (p.date === d) pay += p.amount;
    out.push({ date: d, label: `${+d.slice(8, 10)}/${+d.slice(5, 7)}`, sales: salesOn(db, d).total, payments: round2(pay) });
  }
  return out;
}
export function methodSplit(db: DB, month: string) {
  const out = { cash: 0, upi: 0, bank: 0, other: 0 };
  for (const p of db.payments) if (monthOf(p.date) === month) out[p.method] += p.amount;
  return { cash: round2(out.cash), upi: round2(out.upi), bank: round2(out.bank), other: round2(out.other) };
}
export function outstandingByCustomer(db: DB) {
  return db.customers.map((c) => ({ customer: c, balance: customerBalance(db, c.id) }));
}
export function inventoryValue(db: DB) {
  return round2(db.products.reduce((s, p) => s + p.stock * p.costPrice, 0));
}
export function lowStock(db: DB) {
  return db.products.filter((p) => p.active && p.stock <= p.minStock);
}
export function supplierBalance(db: DB, supplierId: string) {
  const s = db.suppliers.find((x) => x.id === supplierId);
  const bought = db.supplierPurchases.filter((p) => p.supplierId === supplierId).reduce((a, p) => a + p.amount, 0);
  const paid = db.supplierPayments.filter((p) => p.supplierId === supplierId).reduce((a, p) => a + p.amount, 0);
  const rec = (db.milkReceipts ?? []).filter((r) => r.supplierId === supplierId);
  const milkBought = rec.reduce((a, r) => a + r.amount, 0);
  const milkPaid = rec.reduce((a, r) => a + r.paid, 0);
  return round2((s?.openingBalance ?? 0) + bought + milkBought - paid - milkPaid);
}
export function topProducts(db: DB, month: string, n = 6) {
  const map = new Map<string, { name: string; qty: number; unit: string; revenue: number }>();
  for (const p of db.purchases) {
    if (monthOf(p.date) !== month) continue;
    const k = p.productId;
    const cur = map.get(k) ?? { name: p.productName, qty: 0, unit: p.unit, revenue: 0 };
    cur.qty += p.qty; cur.revenue += p.amount;
    map.set(k, cur);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

/* ---------------- P&L ---------------- */
export function pnl(db: DB, month: string) {
  const milkRevenue = db.milkEntries.filter((e) => monthOf(e.date) === month && !e.absent).reduce((s, e) => s + e.amount, 0);
  const productRevenue = db.purchases.filter((p) => monthOf(p.date) === month).reduce((s, p) => s + p.amount, 0);
  const productCost = db.purchases.filter((p) => monthOf(p.date) === month).reduce((s, p) => {
    const prod = db.products.find((x) => x.id === p.productId);
    return s + (prod ? p.qty * prod.costPrice : p.amount * 0.85);
  }, 0);
  const otherRevenue = db.otherCharges.filter((o) => monthOf(o.date) === month).reduce((s, o) => s + o.amount, 0);
  const milkLitres = db.milkEntries.filter((e) => monthOf(e.date) === month && !e.absent).reduce((s, e) => s + e.qty, 0);
  const milkCost = milkLitres * db.settings.milkCostPerL;
  const revenue = round2(milkRevenue + productRevenue + otherRevenue);
  const cogs = round2(productCost + milkCost);
  const gross = round2(revenue - cogs);
  const salaries = db.workers.reduce((s, w) => s + (w.active ? salaryStatus(db, w.id, month).payable : 0), 0);
  const expenseCats = new Map<string, number>();
  let expensesTotal = 0;
  for (const e of db.expenses) if (monthOf(e.date) === month) { expensesTotal += e.amount; expenseCats.set(e.category, (expenseCats.get(e.category) ?? 0) + e.amount); }
  const opex = round2(salaries + expensesTotal);
  return {
    month,
    milkRevenue: round2(milkRevenue), productRevenue: round2(productRevenue), otherRevenue: round2(otherRevenue), revenue,
    milkCost: round2(milkCost), productCost: round2(productCost), cogs, gross,
    salaries: round2(salaries), expenses: round2(expensesTotal),
    expenseCats: [...expenseCats.entries()].sort((a, b) => b[1] - a[1]),
    opex, net: round2(gross - opex),
  };
}

/* ---------------- notifications ---------------- */
export interface Notice { id: string; tone: "bad" | "warn" | "info" | "ok"; title: string; sub: string; route: string; params?: Record<string, string>; }
export function notices(db: DB): Notice[] {
  const out: Notice[] = [];
  const t = todayISO();
  const m = monthNow();
  const pendingReq = db.accessRequests.filter((r) => r.status === "pending");
  if (pendingReq.length) out.push({ id: "req", tone: "warn", title: `${pendingReq.length} access request${pendingReq.length > 1 ? "s" : ""} waiting`, sub: pendingReq.map((r) => r.name).join(", "), route: "customers", params: { tab: "requests" } });
  const ls = lowStock(db);
  if (ls.length) out.push({ id: "low", tone: "bad", title: `${ls.length} product${ls.length > 1 ? "s" : ""} low on stock`, sub: ls.slice(0, 3).map((p) => p.name).join(", ") + (ls.length > 3 ? "…" : ""), route: "products" });
  const today = dayCash(db, t);
  if (!today.closing) out.push({ id: "close", tone: "warn", title: "Daily closing pending", sub: `Expected cash ₹${today.expected.toLocaleString("en-IN")}`, route: "cashbook" });
  const prev = addMonths(m, -1);
  const unbilled = db.customers.filter((c) => c.active && !db.bills.some((b) => b.customerId === c.id && b.month === prev));
  if (unbilled.length) out.push({ id: "bills", tone: "info", title: `${unbilled.length} bill${unbilled.length > 1 ? "s" : ""} not generated for last month`, sub: monthLabel(prev), route: "billing" });
  const big = outstandingByCustomer(db).filter((x) => x.balance >= 1500);
  if (big.length) out.push({ id: "out", tone: "bad", title: `${big.length} customer${big.length > 1 ? "s" : ""} with high pending`, sub: `₹${round2(big.reduce((s, x) => s + Math.max(0, x.balance), 0)).toLocaleString("en-IN")} outstanding`, route: "customers" });
  const salPend = db.workers.filter((w) => w.active && salaryStatus(db, w.id, m).status !== "paid");
  if (salPend.length) out.push({ id: "sal", tone: "warn", title: "Salaries pending this month", sub: salPend.map((w) => w.name).join(", "), route: "staff", params: { tab: "salaries" } });
  const supDue = db.suppliers.filter((s) => supplierBalance(db, s.id) > 0);
  if (supDue.length) out.push({ id: "sup", tone: "info", title: "Supplier payments due", sub: supDue.map((s) => s.name).join(", "), route: "suppliers" });
  const milkMissing = db.customers.filter((c) => c.active && c.defaultMilkQty > 0 && !db.milkEntries.some((e) => e.customerId === c.id && e.date === t));
  if (milkMissing.length && t.slice(8, 10) !== "01") out.push({ id: "milk", tone: "info", title: "Today's milk entry incomplete", sub: `${milkMissing.length} customer${milkMissing.length > 1 ? "s" : ""} not entered`, route: "milk" });
  return out;
}
export const monthLabel = (m: string) =>
  new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });

/* ---------------- permission matrix (server-side enforced in store) ---------------- */
export const ROLE_PERMS: Record<string, Set<import("./types").Perm>> = {
  owner: new Set(["customers.manage","customers.view","milk.edit","milk.view","rates.manage","products.manage","products.view","payments.record","purchases.record","charges.record","bills.manage","staff.manage","suppliers.manage","expenses.manage","cash.manage","reports.view","excel.io","audit.view","settings.manage","whatsapp.send"]),
  manager: new Set(["customers.manage","customers.view","milk.edit","milk.view","rates.manage","products.manage","products.view","payments.record","purchases.record","charges.record","bills.manage","staff.manage","suppliers.manage","expenses.manage","cash.manage","reports.view","excel.io","whatsapp.send"]),
  cashier: new Set(["customers.view","milk.view","products.view","payments.record","purchases.record","charges.record","bills.manage","reports.view","whatsapp.send"]),
  milkstaff: new Set(["customers.view","milk.edit","milk.view","products.view"]),
  customer: new Set([]),
};
/** Owner & manager can edit milk for any date; milk staff only today and the previous 2 days. */
export function canEditMilkDate(role: string | undefined, date: string): boolean {
  if (!can(role, "milk.edit")) return false;
  if (role === "owner" || role === "manager") return true;
  const t = todayISO();
  return date <= t && date >= shiftDate(t, -2);
}
export const can = (role: string | undefined, perm: import("./types").Perm) =>
  !!role && (ROLE_PERMS[role]?.has(perm) ?? false);

export type { Customer, Worker };
