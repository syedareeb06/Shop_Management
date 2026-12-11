import React, { useEffect } from "react";
import { X, ChevronLeft, ChevronRight, Search, Inbox, Globe } from "lucide-react";
import { useApp } from "../lib/store";
import { monthLabel } from "../lib/calc";
import { LANG_OPTIONS, type Lang } from "../lib/i18n";
import GooeyNav from "./reactbits/GooeyNav";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/* ---------------- buttons ---------------- */
type BtnVariant = "primary" | "soft" | "outline" | "ghost" | "danger" | "cream" | "warn";
const btnStyles: Record<BtnVariant, string> = {
  primary: "bg-pine-600 text-white hover:bg-pine-700 active:scale-[.98] shadow-sm shadow-pine-900/15",
  soft: "bg-pine-100 text-pine-800 hover:bg-pine-200 active:scale-[.98] dark:bg-pine-900/45 dark:text-pine-200 dark:hover:bg-pine-900/70",
  outline: "border border-line bg-card text-ink hover:bg-pine-50 hover:border-pine-300 active:scale-[.98] dark:bg-dcard dark:text-dink dark:border-dline dark:hover:bg-dcard2 dark:hover:border-pine-700",
  ghost: "text-inksoft hover:bg-pine-50 hover:text-ink active:scale-[.98] dark:text-dmute dark:hover:bg-dcard2 dark:hover:text-dink",
  danger: "bg-bad-500 text-white hover:bg-bad-600 active:scale-[.98] shadow-sm shadow-bad-600/15",
  warn: "bg-warn-500 text-white hover:bg-warn-600 active:scale-[.98]",
  cream: "bg-cream-500 text-pine-950 hover:bg-cream-400 active:scale-[.98] shadow-sm",
};
export function Btn({ variant = "primary", size = "md", className, children, ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "xs" | "sm" | "md" }) {
  const sz = size === "xs" ? "px-2.5 py-1 text-xs rounded-lg gap-1" : size === "sm" ? "px-3 py-1.5 text-[12.5px] rounded-[9px] gap-1.5" : "px-4 py-2 text-[13.5px] rounded-[10px] gap-2";
  return (
    <button className={cx("inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap", sz, btnStyles[variant], className)} {...rest}>
      {children}
    </button>
  );
}

/* ---------------- badges ---------------- */
type Tone = "ok" | "bad" | "warn" | "info" | "neutral" | "pine" | "cream";
const tones: Record<Tone, string> = {
  ok: "bg-ok-100/90 text-ok-600 ring-1 ring-inset ring-ok-500/20 dark:bg-ok-500/15 dark:text-emerald-300 dark:ring-emerald-400/20",
  bad: "bg-bad-100/90 text-bad-600 ring-1 ring-inset ring-bad-500/20 dark:bg-bad-500/15 dark:text-red-300 dark:ring-red-400/20",
  warn: "bg-warn-100/90 text-warn-600 ring-1 ring-inset ring-warn-500/20 dark:bg-warn-500/15 dark:text-amber-300 dark:ring-amber-400/20",
  info: "bg-info-100/90 text-info-600 ring-1 ring-inset ring-info-500/20 dark:bg-info-500/15 dark:text-sky-300 dark:ring-sky-400/20",
  neutral: "bg-ink/[0.05] text-inksoft ring-1 ring-inset ring-ink/10 dark:bg-dink/[0.08] dark:text-dmute dark:ring-white/10",
  pine: "bg-pine-100/90 text-pine-700 ring-1 ring-inset ring-pine-500/20 dark:bg-pine-900/45 dark:text-pine-200 dark:ring-pine-400/20",
  cream: "bg-cream-100/90 text-cream-700 ring-1 ring-inset ring-cream-500/25 dark:bg-cream-500/15 dark:text-cream-400 dark:ring-cream-400/20",
};
export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cx("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide", tones[tone], className)}>{children}</span>;
}
export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { tone: Tone; label: string }> = {
    paid: { tone: "ok", label: "Paid" }, active: { tone: "ok", label: "Active" }, approved: { tone: "ok", label: "Approved" }, tallied: { tone: "ok", label: "Tallied" },
    partial: { tone: "warn", label: "Partially Paid" }, pending: { tone: "bad", label: "Pending" }, inactive: { tone: "neutral", label: "Inactive" },
    rejected: { tone: "bad", label: "Rejected" }, short: { tone: "bad", label: "Short" }, excess: { tone: "info", label: "Excess" },
  };
  const m = map[status] ?? { tone: "neutral" as Tone, label: status };
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

/* ---------------- cards ---------------- */
export function Card({ className, children, onClick }: { className?: string; children: React.ReactNode; onClick?: () => void }) {
  return <div onClick={onClick} className={cx("card", onClick && "cursor-pointer card-hover", className)}>{children}</div>;
}
export function CardHead({ title, sub, right, className }: { title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-start justify-between gap-3 px-4 sm:px-5 pt-4 pb-3", className)}>
      <div>
        <h3 className="font-display font-semibold text-[15px] leading-tight">{title}</h3>
        {sub && <p className="text-xs text-mute dark:text-dmute mt-0.5">{sub}</p>}
      </div>
      {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
    </div>
  );
}

/* ---------------- stat card ---------------- */
export function StatCard({ label, value, icon: Icon, tone = "pine", sub, onClick, delay }: {
  label: string; value: React.ReactNode; icon: any; tone?: Tone; sub?: React.ReactNode; onClick?: () => void; delay?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "card card-hover text-left p-4 relative overflow-hidden group flex flex-col justify-between",
        onClick ? "cursor-pointer" : "cursor-default"
      )}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <span className={cx("absolute inset-x-0 top-0 h-[2.5px] opacity-85", tone === "bad" ? "bg-bad-500" : tone === "warn" ? "bg-warn-500" : tone === "info" ? "bg-info-500" : tone === "cream" ? "bg-cream-500" : tone === "ok" ? "bg-ok-500" : tone === "neutral" ? "bg-mute/50" : "bg-pine-500")} />
      <div className="flex items-start justify-between gap-2 w-full">
        <span className="text-[11px] font-semibold uppercase tracking-[.07em] text-mute dark:text-dmute leading-snug">{label}</span>
        <span className={cx("p-1.5 rounded-[9px] -mt-0.5 -mr-0.5 transition-transform duration-150 group-hover:scale-105 shrink-0", tones[tone])}><Icon size={14} /></span>
      </div>
      <div className="num font-display font-bold text-[20px] sm:text-[23px] leading-tight mt-2 tracking-tight text-ink dark:text-dink">{value}</div>
      {sub && <div className="text-[11.5px] text-mute dark:text-dmute mt-1.5 leading-snug truncate w-full">{sub}</div>}
    </button>
  );
}

/* ---------------- form ---------------- */
export function Field({ label, children, hint, className }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="lbl">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-mute dark:text-dmute mt-1">{hint}</span>}
    </label>
  );
}
export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cx("relative", className)}>
      <Search size={14} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-mute dark:text-dmute pointer-events-none" />
      <input className="inp pl-9 pr-8" value={value} onChange={(e) => onChange(e.target.value)} aria-label={placeholder ?? "Search"} placeholder={placeholder ?? "Search…"} />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink dark:hover:text-dink cursor-pointer"><X size={13} /></button>}
    </div>
  );
}

/* ---------------- modal ---------------- */
export function Modal({ open, onClose, title, sub, children, wide, printable }: {
  open: boolean; onClose: () => void; title: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode; wide?: boolean; printable?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-pine-950/60 backdrop-blur-[3px] anim-fade no-print" onClick={onClose} />
      <div className={cx("relative card anim-pop w-full max-h-[92vh] sm:max-h-[86vh] flex flex-col rounded-b-none sm:rounded-b-[14px] shadow-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg", printable && "print-area")}>
        <div className="flex items-start justify-between px-5 pt-4 pb-3.5 border-b border-line dark:border-dline no-print">
          <div>
            <h3 className="font-display font-bold text-[16px] tracking-tight">{title}</h3>
            {sub && <p className="text-xs text-mute dark:text-dmute mt-0.5">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2 text-mute hover:text-ink dark:hover:text-dink transition-colors cursor-pointer"><X size={16} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4 grow">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ open, onClose, onYes, title, sub, yesLabel = "Yes, continue", danger }: {
  open: boolean; onClose: () => void; onYes: () => void; title: string; sub?: string; yesLabel?: string; danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {sub && <p className="text-sm text-inksoft dark:text-dmute">{sub}</p>}
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn variant={danger ? "danger" : "primary"} onClick={() => { onYes(); onClose(); }}>{yesLabel}</Btn>
      </div>
    </Modal>
  );
}

/* ---------------- tabs / segmented ---------------- */
export function Tabs({ tabs, active, onChange }: { tabs: { id: string; label: string; icon?: any; badge?: number }[]; active: string; onChange: (id: string) => void }) {
  const theme = useApp((s) => s.theme);
  const dark = theme === "dark";
  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === active));
  return (
    <div className="max-w-full overflow-x-auto pb-0.5">
      <GooeyNav
        items={tabs.map((t) => ({
          icon: t.icon ? <t.icon size={13.5} /> : undefined,
          label: (
            <span className="inline-flex items-center gap-1.5">
              {t.label}
              {!!t.badge && (
                <span className="text-[10px] px-1.5 py-px rounded-full font-bold num bg-bad-500 text-white">
                  {t.badge}
                </span>
              )}
            </span>
          ),
        }))}
        activeIndex={activeIndex}
        onChange={(idx) => {
          const target = tabs[idx];
          if (target) onChange(target.id);
        }}
        color="#131389"
        activeTextColor="#ffffff"
        theme={dark ? "dark" : "light"}
        size="sm"
        frame
        className="border border-line dark:border-dline rounded-full"
      />
    </div>
  );
}

/* ---------------- misc ---------------- */
export function MonthNav({ month, onChange, className }: { month: string; onChange: (m: string) => void; className?: string }) {
  const shift = (d: number) => {
    const dt = new Date(+month.slice(0, 4), +month.slice(5, 7) - 1 + d, 1);
    onChange(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
  };
  return (
    <div className={cx("flex items-center gap-1 card px-1.5 py-1", className)}>
      <button type="button" aria-label="Previous month" title="Previous month" onClick={() => shift(-1)} className="p-1.5 rounded-lg hover:bg-pine-100 dark:hover:bg-dcard2 cursor-pointer"><ChevronLeft size={15} /></button>
      <span className="font-display font-semibold text-sm min-w-[118px] text-center">{monthLabel(month)}</span>
      <button type="button" aria-label="Next month" title="Next month" onClick={() => shift(1)} className="p-1.5 rounded-lg hover:bg-pine-100 dark:hover:bg-dcard2 cursor-pointer"><ChevronRight size={15} /></button>
    </div>
  );
}

export function Pagination({ page, setPage, total, per }: { page: number; setPage: (p: number) => void; total: number; per: number }) {
  const pages = Math.max(1, Math.ceil(total / per));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 pt-3">
      <span className="text-xs text-mute dark:text-dmute">Page {page} of {pages} · {total} records</span>
      <div className="flex gap-1">
        <Btn size="xs" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={13} /> Prev</Btn>
        <Btn size="xs" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={13} /></Btn>
      </div>
    </div>
  );
}

export function EmptyState({ title, sub, action, icon: Icon = Inbox }: { title: string; sub?: string; action?: React.ReactNode; icon?: any }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
      <span className="p-3 rounded-xl bg-pine-50 dark:bg-dcard2 text-pine-500 mb-3"><Icon size={22} /></span>
      <p className="font-display font-semibold text-sm">{title}</p>
      {sub && <p className="text-xs text-mute dark:text-dmute mt-1 max-w-[300px]">{sub}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Avatar({ name, size = 34, tone = "pine" }: { name: string; size?: number; tone?: "pine" | "cream" }) {
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className={cx("inline-flex items-center justify-center rounded-full font-display font-bold shrink-0", tone === "cream" ? "bg-cream-100 text-cream-700 dark:bg-cream-500/20 dark:text-cream-400" : "bg-pine-100 text-pine-700 dark:bg-pine-900/50 dark:text-pine-200")}
      style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials}
    </span>
  );
}

export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);
  const style = { ok: "border-ok-500/40 text-ok-600", bad: "border-bad-500/40 text-bad-600", warn: "border-warn-500/40 text-warn-600", info: "border-info-500/40 text-info-600" };
  return (
    <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 w-[min(92vw,340px)] no-print">
      {toasts.map((t) => (
        <div key={t.id} className={cx("card anim-slide border-l-4 px-3.5 py-2.5 text-[13px] font-medium shadow-lg bg-card dark:bg-dcard flex items-start justify-between gap-2", style[t.tone])}>
          <span>{t.msg}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(t.id)} className="text-mute hover:text-ink dark:hover:text-dink shrink-0 mt-0.5 cursor-pointer"><X size={13} /></button>
        </div>
      ))}
    </div>
  );
}

export function TableWrap({ children, className, maxHeight }: { children: React.ReactNode; className?: string; maxHeight?: string }) {
  return <div className={cx("card overflow-hidden", className)}><div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>{children}</div></div>;
}

export function Money({ v, strong, className }: { v: number; strong?: boolean; className?: string }) {
  const neg = v < 0;
  return (
    <span className={cx("num", strong && "font-bold", neg ? "text-ok-600 dark:text-emerald-300" : v > 0 ? "" : "text-mute dark:text-dmute", className)}>
      {neg ? "−" : ""}₹{Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
    </span>
  );
}

export function LangSelect({ className }: { className?: string }) {
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  return (
    <div
      className={cx(
        "relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] border border-line dark:border-dline bg-card/85 dark:bg-dcard/85 text-[12px] font-semibold text-ink dark:text-dink hover:border-pine-400 transition-colors",
        className
      )}
      title="Select Language"
    >
      <Globe size={13} className="text-pine-600 dark:text-pine-300 shrink-0" />
      <select
        aria-label="Language"
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="bg-transparent text-inherit font-semibold outline-none cursor-pointer pr-1 text-[12px] leading-none"
      >
        {LANG_OPTIONS.map((o) => (
          <option key={o.code} value={o.code} className="bg-card text-ink dark:bg-dcard dark:text-dink">
            {o.native}
          </option>
        ))}
      </select>
    </div>
  );
}
