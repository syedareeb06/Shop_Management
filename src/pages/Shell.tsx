import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  LayoutDashboard, Users, UserPlus, Milk, PackageOpen, ShoppingCart, Receipt, Briefcase, Truck,
  Flame, Wallet, MessageCircle, FileBarChart2, FileSpreadsheet, ScrollText, Settings, LogOut,
  Moon, Sun, Bell, Menu, Search, X, ChevronRight, Store, IndianRupee, Scale, AlertTriangle,
} from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { can, notices, customerBalance, type Notice } from "../lib/calc";
import { cx, Badge, Avatar, Toasts } from "../components/ui";
import { CloudBadge } from "../components/CloudUI";
import { inr } from "../lib/format";
import type { Perm } from "../lib/types";

interface NavItem { route: string; label: string; icon: any; perm?: Perm; badge?: () => number; }
interface NavGroup { title: string; items: NavItem[]; }

const GROUPS: NavGroup[] = [
  { title: "Overview", items: [{ route: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  {
    title: "Customers",
    items: [
      { route: "customers", label: "All Customers", icon: Users },
      { route: "customers", label: "Access Requests", icon: UserPlus, perm: "customers.manage" },
    ],
  },
  { title: "Milk", items: [{ route: "milk", label: "Milk Book", icon: Milk, perm: "milk.view" }] },
  { title: "Catalogue", items: [{ route: "products", label: "Products & Inventory", icon: PackageOpen, perm: "products.view" }] },
  { title: "Money", items: [
    { route: "sales", label: "Sales & Payments", icon: ShoppingCart, perm: "customers.view" },
    { route: "billing", label: "Monthly Bills", icon: Receipt, perm: "customers.view" },
  ]},
  { title: "Operations", items: [
    { route: "staff", label: "Staff & Salaries", icon: Briefcase, perm: "staff.manage" },
    { route: "suppliers", label: "Suppliers", icon: Truck, perm: "suppliers.manage" },
    { route: "expenses", label: "Expenses", icon: Flame, perm: "expenses.manage" },
    { route: "cashbook", label: "Cash Book", icon: Wallet, perm: "cash.manage" },
  ]},
  { title: "Insights", items: [
    { route: "whatsapp", label: "WhatsApp", icon: MessageCircle, perm: "whatsapp.send" },
    { route: "reports", label: "Reports & P/L", icon: FileBarChart2, perm: "reports.view" },
    { route: "excel", label: "Excel Import/Export", icon: FileSpreadsheet, perm: "excel.io" },
  ]},
  { title: "System", items: [
    { route: "audit", label: "Audit Logs", icon: ScrollText, perm: "audit.view" },
    { route: "settings", label: "Settings", icon: Settings, perm: "settings.manage" },
  ]},
];

export function PageHead({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5 anim-rise">
      <div>
        <h1 className="font-display font-bold text-[22px] sm:text-[26px] leading-tight tracking-tight">{title}</h1>
        {sub && <p className="text-[13px] text-mute dark:text-dmute mt-1">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

function GlobalSearch() {
  const db = useDb();
  const nav = useApp((s) => s.nav);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, []);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const out: { kind: string; label: string; sub: string; go: () => void; icon: any }[] = [];
    for (const c of db.customers)
      if (c.name.toLowerCase().includes(s) || c.mobile.includes(s) || c.code.toLowerCase().includes(s))
        out.push({ kind: "Customer", label: c.name, sub: `${c.code} · ${c.mobile} · pending ${inr(customerBalance(db, c.id))}`, go: () => nav("customer", { id: c.id }), icon: Users });
    for (const p of db.products)
      if (p.name.toLowerCase().includes(s))
        out.push({ kind: "Product", label: p.name, sub: `${p.stock} ${p.unit} in stock · ₹${p.price}/${p.unit}`, go: () => nav("products", { tab: "products", q: p.name }), icon: PackageOpen });
    for (const w of db.workers)
      if (w.name.toLowerCase().includes(s))
        out.push({ kind: "Worker", label: w.name, sub: `${w.role} · ₹${w.monthlySalary.toLocaleString("en-IN")}/mo`, go: () => nav("staff"), icon: Briefcase });
    for (const sp of db.suppliers)
      if (sp.name.toLowerCase().includes(s))
        out.push({ kind: "Supplier", label: sp.name, sub: sp.products, go: () => nav("suppliers"), icon: Truck });
    return out.slice(0, 8);
  }, [q, db]);

  return (
    <div ref={box} className="relative hidden md:block w-[300px]">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <input
        className="inp pl-8 !py-1.5 !text-[13px] !rounded-full"
        placeholder="Search customers, products, staff…"
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute top-full mt-2 left-0 right-0 card p-1.5 z-40 anim-pop shadow-xl">
          {results.length === 0 && <p className="text-xs text-mute dark:text-dmute px-3 py-2.5">No matches for “{q}”.</p>}
          {results.map((r, i) => (
            <button key={i} onClick={() => { r.go(); setOpen(false); setQ(""); }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 text-left transition-colors">
              <span className="p-1.5 rounded-lg bg-pine-100 text-pine-700 dark:bg-pine-900/50 dark:text-pine-200 shrink-0"><r.icon size={13} /></span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold truncate">{r.label}</span>
                <span className="block text-[11px] text-mute dark:text-dmute truncate">{r.sub}</span>
              </span>
              <Badge tone="neutral" className="ml-auto shrink-0">{r.kind}</Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NotifBell() {
  const db = useDb();
  const nav = useApp((s) => s.nav);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = useMemo(() => notices(db), [db]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, []);
  const toneDot: Record<Notice["tone"], string> = { bad: "bg-bad-500", warn: "bg-warn-500", info: "bg-info-500", ok: "bg-ok-500" };
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} className="relative p-2 rounded-[10px] hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors">
        <Bell size={17} />
        {list.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-bad-500 pulse-dot" />}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-[320px] card p-1.5 z-40 anim-pop shadow-xl">
          <p className="px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Notifications · {list.length}</p>
          {list.length === 0 && <p className="text-xs text-mute dark:text-dmute px-3 pb-3">All clear — nothing needs attention. 🎉</p>}
          <div className="max-h-[320px] overflow-y-auto">
            {list.map((n) => (
              <button key={n.id} onClick={() => { nav(n.route, n.params ?? {}); setOpen(false); }}
                className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 text-left">
                <span className={cx("w-2 h-2 rounded-full mt-1.5 shrink-0", toneDot[n.tone])} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold leading-tight">{n.title}</span>
                  <span className="block text-[11px] text-mute dark:text-dmute mt-0.5 truncate">{n.sub}</span>
                </span>
                <ChevronRight size={13} className="ml-auto mt-1 text-mute shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { route, params, nav, sidebarOpen, setSidebar, theme, toggleTheme, logout, currentUser } = useApp();
  const db = useDb();
  const user = currentUser();
  const role = user?.role ?? "cashier";

  const visible = (g: NavGroup) =>
    g.items
      .filter((it) => !it.perm || can(role, it.perm))
      .filter((it, i, arr) => arr.findIndex((x) => x.label === it.label) === i || i === 0);

  const activeLabel = GROUPS.flatMap((g) => g.items).find((i) => i.route === route)?.label;

  return (
    <div className="min-h-screen ambient flex">
      {/* sidebar */}
      <aside className={cx(
        "fixed lg:sticky top-0 z-40 h-screen w-[248px] shrink-0 bg-pine-900 dark:bg-pine-950 text-pine-100 flex flex-col transition-transform duration-300 lg:translate-x-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex items-center gap-2.5 px-5 h-16 border-b border-white/10 shrink-0">
          <span className="w-9 h-9 rounded-[10px] bg-cream-500 text-pine-950 flex items-center justify-center shadow-md shadow-pine-950/50"><Milk size={18} /></span>
          <div className="min-w-0">
            <p className="font-display font-bold text-[15px] leading-none text-white">ShopKhata</p>
            <p className="text-[10.5px] text-pine-300 truncate mt-0.5">{db.settings.shopName}</p>
          </div>
          <button className="ml-auto lg:hidden p-1.5 text-pine-300 hover:text-white" onClick={() => setSidebar(false)}><X size={16} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-4">
          {GROUPS.map((g) => {
            const items = visible(g);
            if (!items.length) return null;
            return (
              <div key={g.title}>
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-[.14em] text-pine-400 mb-1.5">{g.title}</p>
                <div className="space-y-0.5">
                  {items.map((it) => {
                    const active = it.label === "Access Requests"
                      ? route === "customers" && params.tab === "requests"
                      : (route === it.route && params.tab !== "requests") || (it.route === "customers" && route === "customer" && it.label === "All Customers");
                    return (
                      <button key={it.label} onClick={() => nav(it.route, it.route === "customers" && it.label === "Access Requests" ? { tab: "requests" } : {})}
                        className={cx("w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13px] font-medium transition-all",
                          active ? "bg-white/12 text-white shadow-sm" : "text-pine-200 hover:bg-white/6 hover:text-white")}>
                        <it.icon size={15} className={active ? "text-cream-400" : ""} />
                        {it.label}
                        {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-cream-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="p-3 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <Avatar name={user?.name ?? "?"} size={32} tone="cream" />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[10.5px] text-pine-300 capitalize">{role === "milkstaff" ? "Milk / Data entry" : role}</p>
            </div>
            <button onClick={logout} title="Sign out" className="p-1.5 rounded-lg text-pine-300 hover:text-white hover:bg-white/10 transition-colors"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-pine-950/50 lg:hidden anim-fade" onClick={() => setSidebar(false)} />}

      {/* main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 flex items-center gap-3 px-4 sm:px-6 bg-paper/85 dark:bg-dpaper/85 backdrop-blur border-b border-line dark:border-dline">
          <button className="lg:hidden p-2 rounded-[10px] hover:bg-pine-50 dark:hover:bg-dcard2" onClick={() => setSidebar(true)}><Menu size={18} /></button>
          <div className="lg:hidden font-display font-semibold text-sm truncate">{activeLabel ?? "ShopKhata"}</div>
          <div className="hidden lg:block text-[13px] text-mute dark:text-dmute">
            <span className="text-ink dark:text-dink font-semibold">{activeLabel}</span>
            <span className="mx-1.5">/</span>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <GlobalSearch />
            <CloudBadge />
            <NotifBell />
            <button onClick={toggleTheme} className="p-2 rounded-[10px] hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors" title="Toggle dark mode">
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>
        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1400px] w-full mx-auto">{children}</main>
        <footer className="px-6 py-4 text-[11px] text-mute dark:text-dmute border-t border-line dark:border-dline flex flex-wrap gap-2 items-center justify-between">
          <span className="flex items-center gap-1.5"><Store size={12} /> {db.settings.shopName} · {db.settings.address}</span>
          <span className="flex items-center gap-1.5"><IndianRupee size={11} /> All amounts in INR · data backed up locally, export anytime from Settings</span>
        </footer>
      </div>
      <Toasts />
    </div>
  );
}
