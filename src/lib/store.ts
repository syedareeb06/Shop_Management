import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DB, User, Role, PayMethod, Settings, MilkReceipt } from "./types";
import type { Lang } from "./i18n";
import { buildSeed, normalizeDb } from "./seed";
import { hashPassword, verifyPassword, checkLoginRateLimit, recordLoginFailure, clearLoginFailures } from "./auth";
import { cleanText, cleanMultiline, cleanPhone } from "./sanitize";
import {
  can, canEditMilkDate, rateForDate, round2, todayISO, monthNow, daysInMonth, pad, buildBill, dayCash, endOfMonth,
} from "./calc";
import type { Perm } from "./types";

export interface Toast { id: number; msg: string; tone: "ok" | "bad" | "info" | "warn"; }
export type Route = string;

const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
let toastSeq = 1;

interface AppState {
  db: DB;
  sessionUserId: string | null;
  route: Route;
  params: Record<string, string>;
  theme: "light" | "dark";
  lang: Lang;
  toasts: Toast[];
  sidebarOpen: boolean;

  /* navigation & ui */
  nav: (route: Route, params?: Record<string, string>) => void;
  setSidebar: (open: boolean) => void;
  toggleTheme: () => void;
  setLang: (lang: Lang) => void;
  toast: (msg: string, tone?: Toast["tone"]) => void;
  dismissToast: (id: number) => void;

  /* auth */
  login: (username: string, password: string) => Promise<string | null>;
  setupOwner: (d: { name: string; username: string; password: string }) => Promise<string | null>;
  logout: () => void;
  currentUser: () => User | null;
  canDo: (perm: Perm) => boolean;

  /* customers */
  saveCustomer: (data: Partial<DB["customers"][number]> & { name: string; mobile: string }, id?: string) => boolean;
  toggleCustomer: (id: string) => void;

  /* milk */
  setMilkEntry: (customerId: string, date: string, raw: string) => void;
  applyMilkPlan: (month: string) => number;
  saveRate: (data: { startDate: string; rate: number; customerId?: string }, id?: string) => void;
  deleteRate: (id: string) => void;
  repriceMilk: (customerId: string, fromDate: string) => number;

  /* products */
  saveProduct: (data: Partial<DB["products"][number]> & { name: string; categoryId: string; unit: string; price: number }, id?: string) => boolean;
  saveCategory: (name: string) => void;
  stockAction: (productId: string, type: "in" | "out" | "adjust", qty: number, note: string) => boolean;

  /* money */
  addPurchase: (d: { customerId: string; productId: string; qty: number; date: string; unitPrice?: number }) => boolean;
  addOtherCharge: (d: { customerId: string; description: string; amount: number; date: string; note: string }) => boolean;
  addPayment: (d: { customerId: string; amount: number; method: PayMethod; date: string; ref: string; note: string }) => boolean;

  /* billing */
  generateBills: (month: string, customerId?: string) => number;

  /* staff */
  saveWorker: (data: Partial<DB["workers"][number]> & { name: string }, id?: string) => boolean;
  addAdvance: (d: { workerId: string; date: string; amount: number; reason: string; method: PayMethod }) => boolean;
  addSalaryPayment: (d: { workerId: string; month: string; amount: number; date: string; method: PayMethod }) => boolean;

  /* suppliers */
  saveSupplier: (data: Partial<DB["suppliers"][number]> & { name: string }, id?: string) => boolean;
  addSupplierPurchase: (d: { supplierId: string; date: string; description: string; amount: number; kind?: "milk" | "item"; qty?: number; unit?: string; rate?: number; fat?: number; snf?: number }) => boolean;
  deleteSupplierPurchase: (id: string) => void;
  addSupplierPayment: (d: { supplierId: string; date: string; amount: number; method: PayMethod; ref: string }) => boolean;
  deleteSupplierPayment: (id: string) => void;

  /* expenses & cash */
  addExpense: (d: { date: string; category: string; description: string; amount: number; method: PayMethod; note: string }) => boolean;
  deleteExpense: (id: string) => void;
  closeDay: (d: { date: string; actual: number; note: string }) => boolean;
  saveDailySale: (d: { date: string; cash: number; online: number; note: string }) => boolean;

  /* supplier milk (received daily with quality readings) */
  addMilkReceipt: (d: Omit<MilkReceipt, "id" | "by">) => boolean;
  deleteMilkReceipt: (id: string) => void;

  /* system */
  saveSettings: (s: Settings) => void;
  addUser: (u: { name: string; username: string; password: string; role: Role }) => Promise<string | null>;
  changeUserPassword: (userId: string, newPassword: string, currentPassword?: string) => Promise<string | null>;
  toggleUserActive: (id: string) => void;
  importCustomers: (rows: { name: string; mobile: string; address: string; openingBalance: number; defaultMilkQty: number }[]) => number;
  importProducts: (rows: { name: string; unit: string; price: number; costPrice: number; stock: number; minStock: number; category: string }[]) => number;
  importMilk: (rows: { customerName: string; date: string; value: string }[]) => { applied: number; skipped: number };
  importBackup: (json: string) => string | null;
  resetDemo: () => void;
  log: (action: string, entity: string, entityId: string, detail: string) => void;
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => {
      /** permission gate — every mutation checks the acting user's role. */
      const guard = (perm: Perm): boolean => {
        const u = get().currentUser();
        if (!u || !can(u.role, perm)) {
          get().toast("Not allowed — your role can't perform this action.", "bad");
          return false;
        }
        return true;
      };
      const actor = () => get().currentUser();
      const log = (action: string, entity: string, entityId: string, detail: string) => {
        const u = actor();
        set((s) => ({
          db: {
            ...s.db,
            audit: [
              { id: uid(), at: todayISO() + " " + new Date().toTimeString().slice(0, 5), user: u?.name ?? "system", role: u?.role ?? "owner", action, entity, entityId, detail },
              ...s.db.audit,
            ].slice(0, 500),
          },
        }));
      };
      const nextCode = (prefix: string, existing: string[]) => {
        const max = existing.reduce((m, c) => Math.max(m, parseInt(c.split("-")[1] || "0", 10) || 0), 0);
        return `${prefix}-${String(max + 1).padStart(3, "0")}`;
      };

      return {
        db: buildSeed(),
        sessionUserId: null,
        route: "dashboard",
        params: {},
        theme: typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light",
        lang: "en",
        toasts: [],
        sidebarOpen: false,

        nav: (route, params = {}) => set({ route, params, sidebarOpen: false }),
        setSidebar: (open) => set({ sidebarOpen: open }),
        toggleTheme: () => {
          const next = get().theme === "dark" ? "light" : "dark";
          document.documentElement.classList.toggle("dark", next === "dark");
          try { localStorage.setItem("shopkhata_theme", next); } catch { /* ignore */ }
          set({ theme: next });
        },
        setLang: (lang) => set({ lang }),
        toast: (msg, tone = "ok") => {
          const id = toastSeq++;
          set((s) => ({ toasts: [...s.toasts, { id, msg, tone }] }));
          setTimeout(() => get().dismissToast(id), 4200);
        },
        dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

        login: async (username, password) => {
          const rl = checkLoginRateLimit("staff_login");
          if (rl.blocked) return `Too many failed attempts. Try again in ${rl.remainingSeconds}s.`;
          const u = get().db.users.find((x) => x.username.toLowerCase() === cleanText(username, 80).toLowerCase());
          if (!u) {
            const failInfo = recordLoginFailure("staff_login");
            return failInfo.locked ? `Invalid username or password. Too many attempts — locked for ${failInfo.remainingSeconds}s.` : "Invalid username or password.";
          }
          if (!u.active) return "This account has been disabled. Contact the shop owner.";
          if (!u.password) return "Owner password is not set yet. Finish setup first.";
          const check = await verifyPassword(password, u.password);
          if (!check.ok) {
            const failInfo = recordLoginFailure("staff_login");
            return failInfo.locked ? `Invalid username or password. Too many attempts — locked for ${failInfo.remainingSeconds}s.` : "Invalid username or password.";
          }
          clearLoginFailures("staff_login");
          if (check.needsUpgrade) {
            const hashed = await hashPassword(password);
            set((s) => ({
              db: { ...s.db, users: s.db.users.map((x) => (x.id === u.id ? { ...x, password: hashed } : x)) },
            }));
          }
          set({ sessionUserId: u.id, route: "dashboard", params: {} });
          get().toast(`Welcome back, ${u.name.split(" ")[0]}!`, "ok");
          return null;
        },
        setupOwner: async ({ name, username, password }) => {
          const owners = get().db.users.filter((x) => x.role === "owner");
          const owner = owners[0];
          if (!owner || !owners.every((x) => !x.password)) return "Owner password is already configured.";
          const cleanUser = username.trim();
          const cleanName = name.trim() || owner.name;
          if (cleanUser.length < 2) return "Enter an owner username (min 2 characters).";
          if (password.length < 6) return "Password must be at least 6 characters.";
          const hashed = await hashPassword(password);
          set((s) => ({
            db: {
              ...s.db,
              settings: { ...s.db.settings, ownerName: cleanName },
              users: s.db.users.map((x) => (x.id === owner.id ? { ...x, name: cleanName, username: cleanUser, password: hashed, active: true } : x)),
            },
            sessionUserId: owner.id,
            route: "dashboard",
            params: {},
          }));
          log("CREATE", "user", cleanUser, "Owner account password configured");
          get().toast(`Owner account ready — welcome, ${cleanName.split(" ")[0]}!`, "ok");
          return null;
        },
        logout: () => set({ sessionUserId: null, route: "login", params: {}, sidebarOpen: false }),
        currentUser: () => get().db.users.find((u) => u.id === get().sessionUserId) ?? null,
        canDo: (perm) => can(get().currentUser()?.role, perm),

        saveCustomer: (data, id) => {
          if (!guard("customers.manage")) return false;
          const db = get().db;
          const clean = {
            ...data,
            name: cleanText(data.name, 100),
            mobile: cleanPhone(data.mobile, 10),
            address: cleanText(data.address, 250),
            notes: cleanMultiline(data.notes, 500),
          };
          if (clean.name.length < 2) { get().toast("Enter customer name", "bad"); return false; }
          if (id) {
            set((s) => ({ db: { ...s.db, customers: s.db.customers.map((c) => (c.id === id ? { ...c, ...clean } : c)) } }));
            log("UPDATE", "customer", id, `Edited ${clean.name}`);
          } else {
            const code = nextCode("C", db.customers.map((c) => c.code));
            set((s) => ({
              db: { ...s.db, customers: [...s.db.customers, { id: uid(), code, name: clean.name, mobile: clean.mobile, address: clean.address, active: true, openingBalance: data.openingBalance ?? 0, defaultMilkQty: data.defaultMilkQty ?? 0, notes: clean.notes, createdAt: todayISO() }] },
            }));
            log("CREATE", "customer", code, `Added customer ${clean.name}`);
          }
          get().toast(id ? "Customer updated" : "Customer added", "ok");
          return true;
        },
        toggleCustomer: (id) => {
          if (!guard("customers.manage")) return;
          const c = get().db.customers.find((x) => x.id === id);
          if (!c) return;
          set((s) => ({ db: { ...s.db, customers: s.db.customers.map((x) => (x.id === id ? { ...x, active: !x.active } : x)) } }));
          log("UPDATE", "customer", c.code, `${c.name} ${c.active ? "deactivated (records preserved)" : "activated"}`);
          get().toast(c.active ? "Customer deactivated — history preserved" : "Customer activated", "info");
        },

        setMilkEntry: (customerId, date, raw) => {
          if (!guard("milk.edit")) return;
          if (!canEditMilkDate(actor()?.role, date)) { get().toast("Milk staff can edit only today and the previous 2 days — ask the owner or manager to change older dates.", "bad"); return; }
          const db = get().db;
          const existing = db.milkEntries.find((e) => e.customerId === customerId && e.date === date);
          const value = raw.trim();
          const rate = rateForDate(db.milkRates, date, customerId) ?? 0;
          let entries = db.milkEntries;
          let desc = "";
          if (value === "" || value === "0") {
            if (!existing) return;
            entries = entries.filter((e) => e !== existing);
            desc = existing.absent ? "A → blank" : `${existing.qty} → ${value === "0" ? "0 (no milk)" : "blank"}`;
            if (value === "0") entries = [...entries, { id: existing.id, customerId, date, qty: 0, absent: false, rate, amount: 0 }];
          } else if (value.toLowerCase() === "a" || value.toLowerCase() === "absent") {
            desc = existing ? `${existing.absent ? "A" : existing.qty} → A (absent)` : "→ A (absent)";
            entries = [...entries.filter((e) => e !== existing), { id: existing?.id ?? uid(), customerId, date, qty: 0, absent: true, rate, amount: 0 }];
          } else {
            const q = Number(value);
            if (!isFinite(q) || q < 0 || q > 25) { get().toast("Enter 0, 0.5, 1, 1.5, 2… or A for absent", "bad"); return; }
            desc = existing ? `${existing.absent ? "A" : existing.qty} → ${q} L` : `→ ${q} L`;
            entries = [...entries.filter((e) => e !== existing), { id: existing?.id ?? uid(), customerId, date, qty: q, absent: false, rate, amount: round2(q * rate) }];
          }
          set((s) => ({ db: { ...s.db, milkEntries: entries } }));
          const c = db.customers.find((x) => x.id === customerId);
          log("UPDATE", "milk_entry", `${c?.code} ${date}`, `${c?.name}: ${desc} @ ₹${rate}/L`);
        },
        applyMilkPlan: (month) => {
          if (!guard("milk.edit")) return 0;
          const db = get().db;
          const t = todayISO();
          const lastDay = month === monthNow() ? Math.min(daysInMonth(month), +t.slice(8, 10)) : daysInMonth(month);
          const added: DB["milkEntries"] = [];
          for (const c of db.customers) {
            if (!c.active || c.defaultMilkQty <= 0) continue;
            for (let d = 1; d <= lastDay; d++) {
              const date = `${month}-${pad(d)}`;
              if (db.milkEntries.some((e) => e.customerId === c.id && e.date === date)) continue;
              if (added.some((e) => e.customerId === c.id && e.date === date)) continue;
              const rate = rateForDate(db.milkRates, date, c.id) ?? 0;
              added.push({ id: uid(), customerId: c.id, date, qty: c.defaultMilkQty, absent: false, rate, amount: round2(c.defaultMilkQty * rate) });
            }
          }
          if (added.length) {
            set((s) => ({ db: { ...s.db, milkEntries: [...s.db.milkEntries, ...added] } }));
            log("CREATE", "milk_plan", month, `Recurring plan applied — ${added.length} entries auto-filled`);
          }
          return added.length;
        },
        saveRate: (data, id) => {
          if (!guard("rates.manage")) return;
          const db = get().db;
          const scope = data.customerId ?? "default";
          if (id) {
            const old = db.milkRates.find((r) => r.id === id);
            set((s) => ({ db: { ...s.db, milkRates: s.db.milkRates.map((r) => (r.id === id ? { ...r, ...data, customerId: data.customerId || undefined } : r)) } }));
            log("UPDATE", "milk_rate", id, `Rate ₹${old?.rate} → ₹${data.rate} from ${data.startDate} (${scope})`);
          } else {
            const dayBefore = (iso: string) => {
              const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() - 1);
              return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
            };
            const rates = db.milkRates
              .map((r) => ((r.customerId ?? "default") === scope && r.startDate < data.startDate && (!r.endDate || r.endDate >= data.startDate) ? { ...r, endDate: dayBefore(data.startDate) } : r));
            set((s) => ({ db: { ...s.db, milkRates: [...rates, { id: uid(), startDate: data.startDate, rate: data.rate, customerId: data.customerId || undefined }] } }));
            log("CREATE", "milk_rate", scope, `New rate ₹${data.rate}/L from ${data.startDate} (${scope})`);
          }
          get().toast("Milk rate saved — applies from its start date onward", "ok");
        },
        deleteRate: (id) => {
          if (!guard("rates.manage")) return;
          const r = get().db.milkRates.find((x) => x.id === id);
          set((s) => ({ db: { ...s.db, milkRates: s.db.milkRates.filter((x) => x.id !== id) } }));
          log("DELETE", "milk_rate", id, `Removed ₹${r?.rate}/L range from ${r?.startDate}`);
          get().toast("Rate range removed", "warn");
        },

        saveProduct: (data, id) => {
          if (!guard("products.manage")) return false;
          const db = get().db;
          const clean = {
            ...data,
            name: cleanText(data.name, 100),
            unit: cleanText(data.unit ?? "pc", 20) || "pc",
            description: cleanMultiline(data.description, 400),
          };
          if (!clean.name) { get().toast("Enter product name", "bad"); return false; }
          if (id) {
            const old = db.products.find((p) => p.id === id)!;
            if (old.price !== clean.price) {
              set((s) => ({ db: { ...s.db, priceHistory: [{ id: uid(), productId: id, date: todayISO(), oldPrice: old.price, newPrice: clean.price!, by: actor()?.name ?? "" }, ...s.db.priceHistory] } }));
              log("UPDATE", "product_price", id, `${clean.name}: ₹${old.price} → ₹${clean.price} (old transactions keep old price)`);
            }
            set((s) => ({ db: { ...s.db, products: s.db.products.map((p) => (p.id === id ? { ...p, ...clean } : p)) } }));
            if (old.price === clean.price) log("UPDATE", "product", id, `Edited ${clean.name}`);
          } else {
            set((s) => ({ db: { ...s.db, products: [...s.db.products, { id: uid(), name: clean.name, categoryId: clean.categoryId, unit: clean.unit, price: clean.price, costPrice: clean.costPrice ?? 0, stock: clean.stock ?? 0, minStock: clean.minStock ?? 0, active: true, description: clean.description }] } }));
            log("CREATE", "product", clean.name, `Added product ${clean.name} @ ₹${clean.price}/${clean.unit}`);
          }
          get().toast(id ? "Product updated" : "Product added", "ok");
          return true;
        },
        saveCategory: (name) => {
          if (!guard("products.manage")) return;
          const db = get().db;
          if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) { get().toast("Category already exists", "warn"); return; }
          set((s) => ({ db: { ...s.db, categories: [...s.db.categories, { id: uid(), name }] } }));
          get().toast("Category added", "ok");
        },
        stockAction: (productId, type, qty, note) => {
          if (!guard("products.manage")) return false;
          const p = get().db.products.find((x) => x.id === productId);
          if (!p) return false;
          const delta = type === "in" ? qty : type === "out" ? -qty : qty;
          const newStock = round2(Math.max(0, p.stock + delta));
          set((s) => ({
            db: {
              ...s.db,
              products: s.db.products.map((x) => (x.id === productId ? { ...x, stock: newStock } : x)),
              stockMoves: [{ id: uid(), productId, date: todayISO(), type, qty: delta, note }, ...s.db.stockMoves],
            },
          }));
          log("UPDATE", "stock", p.name, `${type === "in" ? "+" : ""}${delta} ${p.unit} (${note || type}) → ${newStock} ${p.unit}`);
          get().toast(`Stock updated: ${newStock} ${p.unit}`, "ok");
          return true;
        },

        addPurchase: (d) => {
          if (!guard("purchases.record")) return false;
          const db = get().db;
          const p = db.products.find((x) => x.id === d.productId);
          const c = db.customers.find((x) => x.id === d.customerId);
          if (!p || !c) { get().toast("Select a valid customer and product", "bad"); return false; }
          if (d.qty <= 0) { get().toast("Quantity must be greater than zero", "bad"); return false; }
          if (d.qty > p.stock) { get().toast(`Only ${p.stock} ${p.unit} in stock`, "warn"); return false; }
          const unitPrice = d.unitPrice ?? p.price;
          const purchase = { id: uid(), customerId: d.customerId, productId: p.id, productName: p.name, unit: p.unit, qty: d.qty, unitPrice, amount: round2(d.qty * unitPrice), date: d.date || todayISO(), by: actor()?.username ?? "" };
          set((s) => ({
            db: {
              ...s.db,
              purchases: [...s.db.purchases, purchase],
              products: s.db.products.map((x) => (x.id === p.id ? { ...x, stock: round2(x.stock - d.qty) } : x)),
              stockMoves: [{ id: uid(), productId: p.id, date: purchase.date, type: "out" as const, qty: -d.qty, note: `Sold to ${c.name}` }, ...s.db.stockMoves],
            },
          }));
          log("CREATE", "purchase", purchase.id, `${c.name}: ${p.name} ${d.qty} ${p.unit} × ₹${unitPrice} = ₹${purchase.amount}`);
          get().toast(`${p.name} added to ${c.name}'s ledger — ₹${purchase.amount.toLocaleString("en-IN")}`, "ok");
          return true;
        },
        addOtherCharge: (d) => {
          if (!guard("charges.record")) return false;
          const desc = cleanText(d.description, 200);
          if (d.amount <= 0 || !desc) { get().toast("Enter a description and a positive amount", "bad"); return false; }
          const c = get().db.customers.find((x) => x.id === d.customerId);
          const charge = { id: uid(), ...d, description: desc, note: cleanMultiline(d.note, 400), by: actor()?.username ?? "" };
          set((s) => ({ db: { ...s.db, otherCharges: [...s.db.otherCharges, charge] } }));
          log("CREATE", "other_charge", charge.id, `${c?.name}: ${desc} — ₹${d.amount}`);
          get().toast(`Charge of ₹${d.amount.toLocaleString("en-IN")} added to ${c?.name}`, "ok");
          return true;
        },
        addPayment: (d) => {
          if (!guard("payments.record")) return false;
          if (d.amount <= 0) { get().toast("Enter a valid amount", "bad"); return false; }
          const c = get().db.customers.find((x) => x.id === d.customerId);
          const ref = cleanText(d.ref, 80);
          const payment = { id: uid(), ...d, ref, note: cleanMultiline(d.note, 400), by: actor()?.username ?? "" };
          set((s) => ({ db: { ...s.db, payments: [...s.db.payments, payment] } }));
          log("CREATE", "payment", payment.id, `₹${d.amount} from ${c?.name} (${d.method.toUpperCase()}${ref ? " " + ref : ""})`);
          get().toast(`Payment of ₹${d.amount.toLocaleString("en-IN")} recorded for ${c?.name}`, "ok");
          return true;
        },

        generateBills: (month, customerId) => {
          if (!guard("bills.manage")) return 0;
          const db = get().db;
          const targets = db.customers.filter((c) => (customerId ? c.id === customerId : c.active));
          const bills = [...db.bills];
          let count = 0;
          for (const c of targets) {
            const fresh = { ...buildBill(db, c.id, month), generatedAt: todayISO() };
            const idx = bills.findIndex((b) => b.customerId === c.id && b.month === month);
            if (idx >= 0) bills[idx] = fresh; else bills.push(fresh);
            count++;
          }
          set((s) => ({ db: { ...s.db, bills } }));
          log("CREATE", "bill", month, `Generated ${count} bill${count > 1 ? "s" : ""} for ${month}${customerId ? " (single customer)" : ""}`);
          get().toast(`${count} bill${count > 1 ? "s" : ""} generated for ${month}`, "ok");
          return count;
        },

        saveWorker: (data, id) => {
          if (!guard("staff.manage")) return false;
          const db = get().db;
          if (id) {
            set((s) => ({ db: { ...s.db, workers: s.db.workers.map((w) => (w.id === id ? { ...w, ...data } : w)) } }));
            log("UPDATE", "worker", id, `Edited ${data.name}`);
          } else {
            const code = nextCode("W", db.workers.map((w) => w.code));
            set((s) => ({ db: { ...s.db, workers: [...s.db.workers, { id: uid(), code, name: data.name, mobile: data.mobile ?? "", role: data.role ?? "Helper", joiningDate: data.joiningDate ?? todayISO(), monthlySalary: data.monthlySalary ?? 0, active: true, notes: data.notes ?? "" }] } }));
            log("CREATE", "worker", code, `Added worker ${data.name} — ₹${data.monthlySalary}/month`);
          }
          get().toast(id ? "Worker updated" : "Worker added", "ok");
          return true;
        },
        addAdvance: (d) => {
          if (!guard("staff.manage")) return false;
          if (d.amount <= 0) { get().toast("Enter a valid amount", "bad"); return false; }
          const w = get().db.workers.find((x) => x.id === d.workerId);
          set((s) => ({ db: { ...s.db, advances: [...s.db.advances, { id: uid(), ...d, by: actor()?.username ?? "" }] } }));
          log("CREATE", "advance", d.workerId, `₹${d.amount} advance to ${w?.name} — ${d.reason}`);
          get().toast(`Advance of ₹${d.amount.toLocaleString("en-IN")} recorded for ${w?.name}`, "ok");
          return true;
        },
        addSalaryPayment: (d) => {
          if (!guard("staff.manage")) return false;
          if (d.amount <= 0) { get().toast("Enter a valid amount", "bad"); return false; }
          const w = get().db.workers.find((x) => x.id === d.workerId);
          set((s) => ({ db: { ...s.db, salaryPayments: [...s.db.salaryPayments, { id: uid(), ...d, by: actor()?.username ?? "" }] } }));
          log("CREATE", "salary_payment", d.workerId, `₹${d.amount} salary for ${w?.name} (${d.month})`);
          get().toast(`Salary payment of ₹${d.amount.toLocaleString("en-IN")} recorded`, "ok");
          return true;
        },

        saveSupplier: (data, id) => {
          if (!guard("suppliers.manage")) return false;
          const db = get().db;
          const clean = {
            ...data,
            name: cleanText(data.name, 100),
            mobile: cleanPhone(data.mobile, 10),
            address: cleanText(data.address, 250),
            products: cleanText(data.products, 160),
            notes: cleanMultiline(data.notes, 500),
          };
          if (!clean.name) { get().toast("Enter supplier name", "bad"); return false; }
          if (id) {
            set((s) => ({ db: { ...s.db, suppliers: s.db.suppliers.map((x) => (x.id === id ? { ...x, ...clean } : x)) } }));
            log("UPDATE", "supplier", id, `Edited ${clean.name}`);
          } else {
            const code = nextCode("S", db.suppliers.map((x) => x.code));
            set((s) => ({ db: { ...s.db, suppliers: [...s.db.suppliers, { id: uid(), code, name: clean.name, mobile: clean.mobile, address: clean.address, products: clean.products, openingBalance: data.openingBalance ?? 0, notes: clean.notes, active: true }] } }));
            log("CREATE", "supplier", code, `Added supplier ${clean.name}`);
          }
          get().toast(id ? "Supplier updated" : "Supplier added", "ok");
          return true;
        },
        addSupplierPurchase: (d) => {
          if (!guard("suppliers.manage")) return false;
          const hasQty = typeof d.qty === "number" && d.qty > 0;
          if (!isFinite(d.amount) || d.amount < 0 || (!hasQty && d.amount <= 0)) {
            get().toast(d.kind === "milk" ? "Enter milk litres (or amount)" : "Enter quantity or valid amount", "bad");
            return false;
          }
          const s = get().db.suppliers.find((x) => x.id === d.supplierId);
          set((st) => ({ db: { ...st.db, supplierPurchases: [...st.db.supplierPurchases, { id: uid(), ...d, amount: round2(d.amount), by: actor()?.username ?? "" }] } }));
          log("CREATE", "supplier_purchase", d.supplierId, `${s?.name}: ${d.description}${d.amount > 0 ? ` — ₹${d.amount}` : " (settled later)"}`);
          get().toast(d.kind === "milk" ? "Supplier milk logged" : "Supplier purchase recorded", "ok");
          return true;
        },
        deleteSupplierPurchase: (id) => {
          if (!guard("suppliers.manage")) return;
          const p = get().db.supplierPurchases.find((x) => x.id === id);
          if (!p) return;
          set((st) => ({ db: { ...st.db, supplierPurchases: st.db.supplierPurchases.filter((x) => x.id !== id) } }));
          log("DELETE", "supplier_purchase", p.supplierId, `Deleted purchase: ${p.description} (₹${p.amount})`);
          get().toast("Supplier purchase deleted", "info");
        },
        addSupplierPayment: (d) => {
          if (!guard("suppliers.manage")) return false;
          if (d.amount <= 0) { get().toast("Enter a valid amount", "bad"); return false; }
          const s = get().db.suppliers.find((x) => x.id === d.supplierId);
          set((st) => ({ db: { ...st.db, supplierPayments: [...st.db.supplierPayments, { id: uid(), ...d, by: actor()?.username ?? "" }] } }));
          log("CREATE", "supplier_payment", d.supplierId, `₹${d.amount} paid to ${s?.name} (${d.method.toUpperCase()})`);
          get().toast("Supplier payment recorded", "ok");
          return true;
        },
        deleteSupplierPayment: (id) => {
          if (!guard("suppliers.manage")) return;
          const p = get().db.supplierPayments.find((x) => x.id === id);
          if (!p) return;
          set((st) => ({ db: { ...st.db, supplierPayments: st.db.supplierPayments.filter((x) => x.id !== id) } }));
          log("DELETE", "supplier_payment", p.supplierId, `Deleted supplier payment of ₹${p.amount}`);
          get().toast("Supplier payment deleted", "info");
        },

        addExpense: (d) => {
          if (!guard("expenses.manage")) return false;
          if (d.amount <= 0 || !d.category) { get().toast("Enter a category and a valid amount", "bad"); return false; }
          set((s) => ({ db: { ...s.db, expenses: [...s.db.expenses, { id: uid(), ...d, by: actor()?.username ?? "" }] } }));
          log("CREATE", "expense", d.category, `${d.description || d.category} — ₹${d.amount} (${d.method})`);
          get().toast(`Expense of ₹${d.amount.toLocaleString("en-IN")} recorded`, "ok");
          return true;
        },
        deleteExpense: (id) => {
          if (!guard("expenses.manage")) return;
          const ex = get().db.expenses.find((x) => x.id === id);
          if (!ex) return;
          set((s) => ({ db: { ...s.db, expenses: s.db.expenses.filter((x) => x.id !== id) } }));
          log("DELETE", "expense", ex.category, `Deleted expense: ${ex.description || ex.category} (₹${ex.amount})`);
          get().toast("Expense deleted", "info");
        },
        saveDailySale: (d) => {
          const u = actor();
          if (!u || !(can(u.role, "cash.manage") || can(u.role, "payments.record"))) { get().toast("Not allowed — your role can't perform this action.", "bad"); return false; }
          if (d.cash < 0 || d.online < 0 || !isFinite(d.cash) || !isFinite(d.online)) { get().toast("Enter valid amounts (0 or more)", "bad"); return false; }
          const existing = get().db.dailySales.find((x) => x.date === d.date);
          const row = { id: existing?.id ?? uid(), date: d.date, cash: round2(d.cash), online: round2(d.online), note: d.note, by: u.username };
          set((st) => ({ db: { ...st.db, dailySales: [...st.db.dailySales.filter((x) => x.date !== d.date), row] } }));
          log(existing ? "UPDATE" : "CREATE", "daily_sales", d.date, `Counter sales: cash ₹${row.cash}, online ₹${row.online}`);
          get().toast("Daily sales saved", "ok");
          return true;
        },
        addMilkReceipt: (d) => {
          if (!guard("suppliers.manage")) return false;
          const sup = get().db.suppliers.find((x) => x.id === d.supplierId);
          if (!sup) { get().toast("Choose a supplier", "bad"); return false; }
          if (!(d.qty > 0)) { get().toast("Enter the litres received", "bad"); return false; }
          const bad = (n: number, max: number) => !isFinite(n) || n < 0 || n > max;
          if (bad(d.fat, 15) || bad(d.snf, 20) || bad(d.water, 100) || bad(d.lrf, 60)) { get().toast("Check the readings: fat ≤ 15%, SNF ≤ 20%, water ≤ 100%, LR ≤ 60", "bad"); return false; }
          if (bad(d.rate, 1000) || bad(d.amount, 10000000) || bad(d.paid, 10000000)) { get().toast("Check rate, amount and money paid", "bad"); return false; }
          if (d.paid > d.amount) { get().toast("Money paid can't be more than the milk amount — record advances under Suppliers → Payment", "bad"); return false; }
          const row = { id: uid(), ...d, by: actor()?.username ?? "" };
          set((st) => ({ db: { ...st.db, milkReceipts: [...st.db.milkReceipts, row] } }));
          log("CREATE", "milk_receipt", d.supplierId, `${sup.name}: ${d.qty} L (${d.shift}), fat ${d.fat}% SNF ${d.snf}% water ${d.water}% LR ${d.lrf} — ₹${d.amount}, paid ₹${d.paid}`);
          get().toast("Milk receipt saved", "ok");
          return true;
        },
        deleteMilkReceipt: (id) => {
          if (!guard("suppliers.manage")) return;
          const r = get().db.milkReceipts.find((x) => x.id === id);
          if (!r) return;
          set((st) => ({ db: { ...st.db, milkReceipts: st.db.milkReceipts.filter((x) => x.id !== id) } }));
          log("DELETE", "milk_receipt", r.supplierId, `Removed ${r.qty} L receipt of ${r.date} (₹${r.amount})`);
          get().toast("Milk receipt removed", "info");
        },
        repriceMilk: (customerId, fromDate) => {
          if (!guard("rates.manage")) return 0;
          const db = get().db;
          let n = 0;
          const entries = db.milkEntries.map((e) => {
            if (e.customerId !== customerId || e.date < fromDate || e.absent) return e;
            const rate = rateForDate(db.milkRates, e.date, customerId) ?? 0;
            if (rate === e.rate) return e;
            n++;
            return { ...e, rate, amount: round2(e.qty * rate) };
          });
          if (n) {
            set((st) => ({ db: { ...st.db, milkEntries: entries } }));
            const c = db.customers.find((x) => x.id === customerId);
            log("UPDATE", "milk_entry", c?.code ?? customerId, `Re-priced ${n} saved milk entries from ${fromDate} to the current rate card`);
          }
          return n;
        },
        closeDay: (d) => {
          if (!guard("cash.manage")) return false;
          const db = get().db;
          const dc = dayCash(db, d.date);
          const closing = { id: uid(), date: d.date, opening: dc.opening, cashIn: dc.cashIn, cashOut: dc.cashOut, expected: dc.expected, actual: d.actual, note: d.note, closedBy: actor()?.name ?? "" };
          set((s) => ({ db: { ...s.db, closings: [...s.db.closings.filter((c) => c.date !== d.date), closing] } }));
          const diff = round2(d.actual - dc.expected);
          log("CREATE", "daily_closing", d.date, `Day closed — expected ₹${dc.expected}, counted ₹${d.actual} (${diff === 0 ? "tallied" : diff > 0 ? "+" + diff + " excess" : diff + " short"})`);
          get().toast(diff === 0 ? "Day closed — cash tallied perfectly ✓" : `Day closed with ${diff > 0 ? "excess" : "shortage"} of ₹${Math.abs(diff)}`, diff === 0 ? "ok" : "warn");
          return true;
        },

        saveSettings: (settings) => {
          if (!guard("settings.manage")) return;
          const clean = {
            ...settings,
            shopName: cleanText(settings.shopName, 120) || "Bilal Dairy & General Store",
            ownerName: cleanText(settings.ownerName, 100),
            mobile: cleanPhone(settings.mobile, 15),
            address: cleanText(settings.address, 250),
          };
          set((s) => ({ db: { ...s.db, settings: clean } }));
          log("UPDATE", "settings", "shop", "Shop settings updated");
          get().toast("Settings saved", "ok");
        },
        addUser: async (u) => {
          if (!guard("settings.manage")) return "Not allowed";
          const db = get().db;
          const cleanName = cleanText(u.name, 100);
          const cleanUsername = cleanText(u.username, 60);
          if (db.users.some((x) => x.username.toLowerCase() === cleanUsername.toLowerCase())) return "Username already taken";
          if (!cleanName || !cleanUsername) return "Enter name and username";
          if (u.password.length < 6) return "Password must be at least 6 characters";
          const hashed = await hashPassword(u.password);
          set((s) => ({ db: { ...s.db, users: [...s.db.users, { id: uid(), ...u, name: cleanName, username: cleanUsername, password: hashed, active: true, createdAt: todayISO() }] } }));
          log("CREATE", "user", cleanUsername, `Created ${u.role} account for ${cleanName}`);
          get().toast("User account created", "ok");
          return null;
        },
        changeUserPassword: async (userId, newPassword, currentPassword) => {
          const cur = actor();
          if (!cur) return "Please sign in first";
          if (cur.role !== "owner" && cur.id !== userId) return "Only the owner can reset another user's password";
          const target = get().db.users.find((x) => x.id === userId);
          if (!target) return "User not found";
          if (cur.id === userId && target.password) {
            const check = await verifyPassword(currentPassword ?? "", target.password);
            if (!check.ok) return "Current password is incorrect";
          }
          if (newPassword.length < 6) return "Password must be at least 6 characters";
          const hashed = await hashPassword(newPassword);
          set((s) => ({
            db: { ...s.db, users: s.db.users.map((x) => (x.id === userId ? { ...x, password: hashed } : x)) },
          }));
          log("UPDATE", "user", target.username, `Updated password for ${target.name}`);
          get().toast(`Password updated for ${target.name}`, "ok");
          return null;
        },
        toggleUserActive: (id) => {
          if (!guard("settings.manage")) return;
          const u = get().db.users.find((x) => x.id === id);
          if (!u || u.role === "owner") return;
          set((s) => ({
            db: { ...s.db, users: s.db.users.map((x) => (x.id === id ? { ...x, active: !x.active } : x)) },
          }));
          log("UPDATE", "user", u.username, `${u.name} login ${u.active ? "disabled" : "enabled"}`);
          get().toast(`${u.name} login ${u.active ? "disabled" : "enabled"}`, "info");
        },

        importCustomers: (rows) => {
          if (!guard("excel.io")) return 0;
          const db = get().db;
          let n = 0;
          const added: DB["customers"] = [];
          let max = db.customers.reduce((m, c) => Math.max(m, parseInt(c.code.split("-")[1] || "0", 10) || 0), 0);
          for (const r of rows) {
            if (db.customers.some((c) => c.mobile === r.mobile)) continue;
            added.push({ id: uid(), code: `C-${String(++max).padStart(3, "0")}`, name: r.name, mobile: r.mobile, address: r.address, active: true, openingBalance: r.openingBalance, defaultMilkQty: r.defaultMilkQty, notes: "Imported from Excel", createdAt: todayISO() });
            n++;
          }
          if (n) {
            set((s) => ({ db: { ...s.db, customers: [...s.db.customers, ...added] } }));
            log("IMPORT", "customer", "excel", `Imported ${n} customers from spreadsheet`);
          }
          get().toast(`Imported ${n} customer${n === 1 ? "" : "s"}${n < rows.length ? ` (${rows.length - n} duplicates skipped)` : ""}`, "ok");
          return n;
        },
        importProducts: (rows) => {
          if (!guard("excel.io")) return 0;
          const db = get().db;
          let n = 0;
          const cats = [...db.categories];
          const prods: DB["products"] = [];
          for (const r of rows) {
            if (db.products.some((p) => p.name.toLowerCase() === r.name.toLowerCase())) continue;
            let cat = cats.find((c) => c.name.toLowerCase() === r.category.toLowerCase());
            if (!cat) { cat = { id: uid(), name: r.category }; cats.push(cat); }
            prods.push({ id: uid(), name: r.name, categoryId: cat.id, unit: r.unit, price: r.price, costPrice: r.costPrice, stock: r.stock, minStock: r.minStock, active: true, description: "Imported from Excel" });
            n++;
          }
          if (n) {
            set((s) => ({ db: { ...s.db, categories: cats, products: [...s.db.products, ...prods] } }));
            log("IMPORT", "product", "excel", `Imported ${n} products from spreadsheet`);
          }
          get().toast(`Imported ${n} product${n === 1 ? "" : "s"}`, "ok");
          return n;
        },
        importMilk: (rows) => {
          if (!guard("excel.io")) return { applied: 0, skipped: 0 };
          const db = get().db;
          let applied = 0, skipped = 0;
          const byName = (name: string) => db.customers.find((c) => c.name.toLowerCase() === name.toLowerCase());
          const rateFor = (date: string, cid: string) => rateForDate(db.milkRates, date, cid) ?? 0;
          const entries = [...db.milkEntries];
          for (const r of rows) {
            const c = byName(r.customerName);
            if (!c) { skipped++; continue; }
            const rate = rateFor(r.date, c.id);
            const existing = entries.find((e) => e.customerId === c.id && e.date === r.date);
            if (existing) { skipped++; continue; }
            if (r.value.toLowerCase() === "a") entries.push({ id: uid(), customerId: c.id, date: r.date, qty: 0, absent: true, rate, amount: 0 });
            else {
              const q = Number(r.value) || 0;
              entries.push({ id: uid(), customerId: c.id, date: r.date, qty: q, absent: false, rate, amount: round2(q * rate) });
            }
            applied++;
          }
          if (applied) {
            set((s) => ({ db: { ...s.db, milkEntries: entries } }));
            log("IMPORT", "milk_entry", "excel", `Imported ${applied} milk entries (${skipped} skipped)`);
          }
          get().toast(`Imported ${applied} milk entries${skipped ? `, ${skipped} skipped (unknown customer / duplicates)` : ""}`, applied ? "ok" : "warn");
          return { applied, skipped };
        },

        importBackup: (json) => {
          if (!guard("settings.manage")) return "Not allowed";
          if (json.length > 10 * 1024 * 1024) return "Backup file is too large (max 10 MB).";
          try {
            const data = JSON.parse(json);
            const need = ["customers", "milkEntries", "purchases", "payments", "products", "settings"];
            if (!data || typeof data !== "object" || need.some((k) => !Array.isArray((data as any)[k]) && typeof (data as any)[k] !== "object"))
              return "This file doesn't look like a ShopKhata backup.";
            const d = data as DB;
            if (typeof d.settings?.shopName !== "string") return "Backup is missing shop settings.";
            set({ db: normalizeDb({ ...d, audit: [{ id: uid(), at: todayISO() + " " + new Date().toTimeString().slice(0, 5), user: actor()?.name ?? "", role: "owner", action: "RESTORE", entity: "database", entityId: "backup", detail: "Database restored from backup file" }, ...(d.audit ?? [])] }) });
            get().toast("Backup restored successfully", "ok");
            return null;
          } catch {
            return "Could not parse the backup file.";
          }
        },
        resetDemo: () => {
          if (!guard("settings.manage")) return;
          const fresh = buildSeed();
          set((s) => ({
            db: {
              ...fresh,
              users: s.db.users,
              settings: { ...fresh.settings, shopName: s.db.settings.shopName, ownerName: s.db.settings.ownerName },
            },
          }));
          get().toast("Shop data cleared — user accounts preserved", "info");
        },
        log,
      };
    },
    {
      name: "shopkhata_v1",
      version: 2,
      migrate: (persisted: unknown) => {
        const state = persisted as Partial<AppState> | undefined;
        if (!state?.db) return state as AppState;
        const db = { ...state.db };
        if (db.settings?.shopName === "Gupta Dairy & General Store") {
          db.settings = {
            ...db.settings,
            shopName: "Bilal Dairy & General Store",
            ownerName: db.settings.ownerName === "Ramesh Gupta" ? "Bilal Ahmed" : db.settings.ownerName,
          };
        }
        if (Array.isArray(db.users)) {
          db.users = db.users.map((u) =>
            u.id === "u1" && u.name === "Ramesh Gupta" ? { ...u, name: "Bilal Ahmed" } : u
          );
        }
        return { ...state, db } as AppState;
      },
      partialize: (s) => ({ db: s.db, sessionUserId: s.sessionUserId, theme: s.theme, lang: s.lang }),
      // older saved data lacks newer collections (milk receipts, daily sales) and may carry the old shop name
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        return { ...current, ...p, db: p.db ? normalizeDb(p.db) : current.db };
      },
    }
  )
);

export const useDb = () => useApp((s) => s.db);
export { endOfMonth };
