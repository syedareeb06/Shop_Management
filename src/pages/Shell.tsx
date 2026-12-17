import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  LayoutDashboard, Users, Milk, PackageOpen, ShoppingCart, Receipt, Briefcase, Truck,
  Flame, Wallet, MessageCircle, FileBarChart2, FileSpreadsheet, ScrollText, Settings, LogOut,
  Moon, Sun, Bell, Menu, Search, X, ChevronRight, Store, IndianRupee, CheckCircle2, Plus, CornerDownLeft, Info, FileText, MapPin, ExternalLink,
} from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { can, notices, customerBalance, lowStock, dayCash, todayISO, type Notice } from "../lib/calc";
import { cx, Badge, Avatar, Toasts, Btn, LangSelect } from "../components/ui";
import { useT } from "../lib/i18n";
import PageBackground from "../components/PageBackground";
import AnimatedList from "../components/reactbits/AnimatedList";
import { CloudBadge } from "../components/CloudUI";
import { inr } from "../lib/format";
import { BILAL_DAIRY_MAPS_URL } from "./InfoPages";
import type { Perm } from "../lib/types";

interface NavItem { route: string; label: string; icon: any; perm?: Perm; }
interface NavGroup { title: string; items: NavItem[]; }

const GROUPS: NavGroup[] = [
  { title: "Overview", items: [{ route: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  {
    title: "Customers",
    items: [
      { route: "customers", label: "All Customers", icon: Users },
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
  { title: "Store Info", items: [
    { route: "about", label: "About & Contact", icon: Info },
    { route: "terms", label: "Terms & Conditions", icon: FileText },
  ]},
];

export function PageHead({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6 anim-rise">
      <div className="min-w-0">
        <h1 className="font-display font-bold text-[22px] sm:text-[26px] leading-tight tracking-tight text-ink dark:text-dink">{title}</h1>
        {sub && <p className="text-[13px] text-mute dark:text-dmute mt-1 max-w-2xl">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

function GlobalSearch() {
  const db = useDb();
  const nav = useApp((s) => s.nav);
  const role = useApp((s) => s.currentUser()?.role ?? "cashier");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onMouse = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
      if (e.key === "Escape") { setOpen(false); inputRef.current?.blur(); }
    };
    window.addEventListener("mousedown", onMouse);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("mousedown", onMouse); window.removeEventListener("keydown", onKey); };
  }, []);

  const quickActions = useMemo(() => {
    const list: { kind: string; label: string; sub: string; go: () => void; icon: any }[] = [];
    if (can(role, "payments.record")) list.push({ kind: "Action", label: "Record Payment", sub: "Log customer cash, UPI or bank receipt", go: () => nav("sales", { tab: "payments" }), icon: Wallet });
    if (can(role, "purchases.record")) list.push({ kind: "Action", label: "Add Product Sale", sub: "Create a ledger sale for a customer", go: () => nav("sales", { tab: "purchases" }), icon: ShoppingCart });
    if (can(role, "milk.view")) list.push({ kind: "Page", label: "Open Milk Sheet", sub: "Daily milk delivery entries & rates", go: () => nav("milk"), icon: Milk });
    if (can(role, "cash.manage")) list.push({ kind: "Page", label: "Daily Cash Book", sub: "Reconcile drawer & close today's cash", go: () => nav("cashbook"), icon: IndianRupee });
    if (can(role, "reports.view")) list.push({ kind: "Page", label: "Profit & Loss Statement", sub: "Live revenue, COGS & operating net", go: () => nav("reports", { tab: "pnl" }), icon: FileBarChart2 });
    return list;
  }, [role, nav]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return quickActions;
    const out: { kind: string; label: string; sub: string; go: () => void; icon: any }[] = [];
    for (const a of quickActions)
      if (a.label.toLowerCase().includes(s)) out.push(a);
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
  }, [q, db, quickActions]);

  useEffect(() => { setSel(0); }, [q, open]);

  const runItem = (r: (typeof results)[number]) => {
    r.go();
    setOpen(false);
    setMobileOpen(false);
    setQ("");
    inputRef.current?.blur();
    mobileInputRef.current?.blur();
  };

  return (
    <>
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => { setMobileOpen(true); setTimeout(() => mobileInputRef.current?.focus(), 20); }}
        aria-label="Open search"
        title="Search ledger, customers, items"
        className="p-2 rounded-[10px] hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors cursor-pointer"
      >
        <Search size={17} />
      </button>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-pine-950/55 backdrop-blur-[2px] flex items-start justify-center p-3 pt-4" onClick={() => setMobileOpen(false)}>
          <div className="card w-full max-w-md p-2 anim-pop shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative flex items-center gap-1.5">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none" />
              <input
                ref={mobileInputRef}
                className="inp pl-9 pr-9 !py-2 !rounded-[10px]"
                placeholder="Search ledger, customers, items…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setMobileOpen(false);
                  if (e.key === "Enter" && results[sel]) { e.preventDefault(); runItem(results[sel]); }
                }}
              />
              <button type="button" onClick={() => { if (q) setQ(""); else setMobileOpen(false); }} aria-label="Close search" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink dark:hover:text-dink p-1 cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="mt-2 max-h-[60vh] overflow-y-auto divide-y divide-line/50 dark:divide-dline/50">
              {results.length === 0 && <p className="text-xs text-mute dark:text-dmute px-3 py-4 text-center">No matches for “{q}”.</p>}
              {results.map((r, i) => (
                <button type="button" key={i} onClick={() => runItem(r)} className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg text-left hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors cursor-pointer">
                  <span className="p-1.5 rounded-lg bg-pine-100 text-pine-700 dark:bg-pine-900/50 dark:text-pine-200 shrink-0"><r.icon size={13} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold truncate">{r.label}</span>
                    <span className="block text-[11px] text-mute dark:text-dmute truncate">{r.sub}</span>
                  </span>
                  <Badge tone={r.kind === "Action" ? "cream" : "neutral"} className="ml-auto shrink-0">{r.kind}</Badge>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
    <div ref={box} className="relative hidden md:block w-[290px] lg:w-[340px]">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute pointer-events-none" />
      <input
        ref={inputRef}
        className="inp pl-9 pr-14 !py-1.5 !text-[13px] !rounded-[10px]"
        placeholder="Search ledger, customers, items…"
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (!open || !results.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setSel((i) => (i + 1) % results.length); }
          if (e.key === "ArrowUp") { e.preventDefault(); setSel((i) => (i - 1 + results.length) % results.length); }
          if (e.key === "Enter" && results[sel]) { e.preventDefault(); runItem(results[sel]); }
        }}
      />
      {!q ? (
        <span className="kbd absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">Ctrl K</span>
      ) : (
        <button onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink dark:hover:text-dink"><X size={13} /></button>
      )}
      {open && (
        <div className="absolute top-full mt-2 left-0 right-0 card p-1.5 z-40 anim-pop shadow-2xl">
          <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-mute dark:text-dmute">
            <span>{q.trim() ? "Search results" : "Quick navigation"}</span>
            <span className="flex items-center gap-1 font-mono font-normal normal-case"><CornerDownLeft size={10} /> Enter</span>
          </div>
          {results.length === 0 && <p className="text-xs text-mute dark:text-dmute px-3 py-3 text-center">No matches for “{q}”.</p>}
          {results.map((r, i) => (
            <button key={i} onMouseEnter={() => setSel(i)} onClick={() => runItem(r)}
              className={cx(
                "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors",
                sel === i ? "bg-pine-100/80 dark:bg-pine-900/50" : "hover:bg-pine-50 dark:hover:bg-dcard2"
              )}>
              <span className="p-1.5 rounded-lg bg-pine-100 text-pine-700 dark:bg-pine-900/50 dark:text-pine-200 shrink-0"><r.icon size={13} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold truncate">{r.label}</span>
                <span className="block text-[11px] text-mute dark:text-dmute truncate">{r.sub}</span>
              </span>
              <Badge tone={r.kind === "Action" ? "cream" : "neutral"} className="ml-auto shrink-0">{r.kind}</Badge>
            </button>
          ))}
        </div>
      )}
    </div>
    </>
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
      <button onClick={() => setOpen(!open)} aria-label="Notifications" className="relative p-2 rounded-[10px] hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors">
        <Bell size={17} />
        {list.length > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-bad-500 pulse-dot ring-2 ring-paper dark:ring-dpaper" />}
      </button>
      {open && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[4.25rem] sm:top-full sm:mt-2 w-auto sm:w-[330px] card p-1.5 z-40 anim-pop shadow-2xl">
          <div className="px-3 py-2 flex items-center justify-between border-b border-line dark:border-dline mb-1">
            <span className="text-[11px] font-bold uppercase tracking-widest text-mute dark:text-dmute">Action Center</span>
            <Badge tone={list.length ? "bad" : "ok"}>{list.length} {list.length === 1 ? "item" : "items"}</Badge>
          </div>
          {list.length === 0 && (
            <div className="px-3 py-6 text-center">
              <CheckCircle2 size={22} className="mx-auto text-ok-500 mb-1.5" />
              <p className="text-xs font-medium text-ink dark:text-dink">All clear</p>
              <p className="text-[11px] text-mute dark:text-dmute mt-0.5">No alerts or pending actions right now.</p>
            </div>
          )}
          {list.length > 0 && (
            <AnimatedList
              items={list}
              keyExtractor={(n) => n.id}
              maxHeight="320px"
              onItemSelect={(n) => { nav(n.route, n.params ?? {}); setOpen(false); }}
              renderItem={(n) => (
                <div className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 text-left transition-colors">
                  <span className={cx("w-2 h-2 rounded-full mt-1.5 shrink-0", toneDot[n.tone])} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold leading-tight">{n.title}</span>
                    <span className="block text-[11px] text-mute dark:text-dmute mt-0.5 truncate">{n.sub}</span>
                  </span>
                  <ChevronRight size={13} className="ml-auto mt-1 text-mute shrink-0" />
                </div>
              )}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { route, params, nav, sidebarOpen, setSidebar, theme, toggleTheme, logout, currentUser } = useApp();
  const { t } = useT();
  const db = useDb();
  const user = currentUser();
  const role = user?.role ?? "cashier";

  const lowStockCount = useMemo(() => lowStock(db).length, [db.products]);
  const todayCashClosed = useMemo(() => !!dayCash(db, todayISO()).closing, [db.closings]);

  const badgeCount = (label: string) => {
    if (label === "Products & Inventory" && lowStockCount > 0) return lowStockCount;
    return 0;
  };

  const visible = (g: NavGroup) =>
    g.items
      .filter((it) => !it.perm || can(role, it.perm))
      .filter((it, i, arr) => arr.findIndex((x) => x.label === it.label) === i || i === 0);

  const activeLabel = useMemo(() => {
    if (route === "customer") return "Customer Profile";
    return GROUPS.flatMap((g) => g.items).find((i) => i.route === route)?.label ?? "ShopKhata";
  }, [route]);

  return (
    <div className="min-h-screen ambient flex relative">
      <PageBackground route={route} theme={theme} />
      {/* sidebar */}
      <aside className={cx(
        "fixed lg:sticky top-0 z-40 h-screen w-[252px] shrink-0 bg-pine-900 dark:bg-pine-950 text-pine-100 flex flex-col border-r border-white/[0.06] transition-transform duration-300 lg:translate-x-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex items-center gap-3 px-5 h-16 border-b border-white/10 shrink-0">
          <span className="w-9 h-9 rounded-[10px] bg-cream-500 text-pine-950 flex items-center justify-center shadow-md shadow-pine-950/50"><Milk size={18} /></span>
          <div className="min-w-0">
            <p className="font-display font-bold text-[15px] leading-none text-white tracking-tight">ShopKhata</p>
            <p className="text-[11px] text-pine-300 truncate mt-0.5">{db.settings.shopName}</p>
          </div>
          <button type="button" aria-label="Close navigation menu" className="ml-auto lg:hidden p-1.5 text-pine-300 hover:text-white cursor-pointer" onClick={() => setSidebar(false)}><X size={16} /></button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3.5 px-3 space-y-4">
          {GROUPS.map((g) => {
            const items = visible(g);
            if (!items.length) return null;
            return (
              <div key={g.title}>
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-[.14em] text-pine-400/90 mb-1.5">{t(g.title)}</p>
                <div className="space-y-0.5">
                  {items.map((it) => {
                    const active = route === it.route || (it.route === "customers" && route === "customer" && it.label === "All Customers");
                    const count = badgeCount(it.label);
                    return (
                      <button key={it.label} onClick={() => nav(it.route, {})}
                        className={cx(
                          "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13px] font-medium transition-all",
                          active ? "bg-white/12 text-white shadow-xs font-semibold" : "text-pine-200/90 hover:bg-white/[0.06] hover:text-white"
                        )}>
                        <it.icon size={15} className={active ? "text-cream-400" : "text-pine-300/80"} />
                        <span className="truncate">{t(it.label)}</span>
                        {count > 0 && (
                          <span className={cx("ml-auto text-[10px] px-1.5 py-px rounded-full font-bold num", active ? "bg-cream-400 text-pine-950" : "bg-bad-500/90 text-white")}>
                            {count}
                          </span>
                        )}
                        {active && count === 0 && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-cream-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 shrink-0 space-y-2">
          {can(role, "cash.manage") && (
            <button
              onClick={() => nav("cashbook")}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-[11px] transition-colors"
            >
              <span className="text-pine-300">{t("Today's register")}</span>
              <span className={cx("font-semibold flex items-center gap-1", todayCashClosed ? "text-emerald-300" : "text-cream-400")}>
                <span className={cx("w-1.5 h-1.5 rounded-full", todayCashClosed ? "bg-emerald-400" : "bg-cream-400 pulse-dot")} />
                {todayCashClosed ? t("Closed") : t("Open")}
              </span>
            </button>
          )}
          <div className="flex items-center gap-2.5 px-2 py-1">
            <Avatar name={user?.name ?? "?"} size={32} tone="cream" />
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[10.5px] text-pine-300 capitalize">{role === "milkstaff" ? "Milk / Data entry" : role}</p>
            </div>
            <button onClick={logout} title="Sign out" aria-label="Sign out" className="p-1.5 rounded-lg text-pine-300 hover:text-white hover:bg-white/10 transition-colors"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-pine-950/55 backdrop-blur-[1px] lg:hidden anim-fade" onClick={() => setSidebar(false)} />}

      {/* main */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="sticky top-0 z-20 h-16 flex items-center gap-2 sm:gap-3 px-3 sm:px-6 bg-paper/85 dark:bg-dpaper/85 backdrop-blur-md border-b border-line dark:border-dline">
          <button type="button" className="lg:hidden p-2 rounded-[10px] hover:bg-pine-50 dark:hover:bg-dcard2 shrink-0" aria-label="Open navigation menu" onClick={() => setSidebar(true)}><Menu size={18} /></button>
          <div className="lg:hidden font-display font-bold text-sm truncate min-w-0">{t(activeLabel)}</div>
          <div className="hidden lg:flex items-center gap-2 text-[13px] text-mute dark:text-dmute">
            <span className="text-ink dark:text-dink font-semibold">{t(activeLabel)}</span>
            <span className="text-line dark:text-dline">/</span>
            <span>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            <GlobalSearch />
            {can(role, "payments.record") && (
              <Btn size="sm" variant="soft" className="hidden md:inline-flex" onClick={() => nav("sales", { tab: "payments" })}>
                <Plus size={14} /> {t("Quick payment")}
              </Btn>
            )}
            <CloudBadge />
            <NotifBell />
            <LangSelect className="!px-2 !py-1.5" />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] border border-line dark:border-dline bg-card/85 dark:bg-dcard2/85 text-xs font-semibold hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun size={15} className="text-cream-400" /> : <Moon size={15} className="text-pine-700" />}
              <span className="hidden sm:inline">{theme === "dark" ? t("Light mode") : t("Dark mode")}</span>
            </button>
          </div>
        </header>
        <main className="flex-1 px-4 sm:px-6 py-6 max-w-[1400px] w-full mx-auto">{children}</main>
        <footer className="px-6 py-4 text-[11.5px] text-mute dark:text-dmute border-t border-line dark:border-dline flex flex-wrap gap-3 items-center justify-between bg-card/55 dark:bg-dcard/45 backdrop-blur-xs">
          <span className="flex items-center gap-1.5 font-medium text-inksoft dark:text-dmute">
            <Store size={12} className="text-pine-600 dark:text-emerald-300" /> {db.settings.shopName}{db.settings.address ? ` · ${db.settings.address}` : ""}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => nav("about")} className="inline-flex items-center gap-1 font-semibold hover:text-pine-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
              <Info size={12} /> {t("About Store")}
            </button>
            <button onClick={() => nav("terms")} className="inline-flex items-center gap-1 font-semibold hover:text-pine-700 dark:hover:text-emerald-300 transition-colors cursor-pointer">
              <FileText size={12} /> {t("Terms & Policy")}
            </button>
            <a href={BILAL_DAIRY_MAPS_URL} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-semibold text-pine-700 dark:text-emerald-300 hover:underline">
              <MapPin size={12} /> BILAL DAIRY on Google <ExternalLink size={10} />
            </a>
            <span className="hidden md:inline-flex items-center gap-1 text-mute/80"><IndianRupee size={11} /> INR</span>
          </div>
        </footer>
      </div>
      <Toasts />
    </div>
  );
}
