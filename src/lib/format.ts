import type { Bill, Customer, Payment, Settings, PayMethod } from "./types";
import { monthLabel, todayISO } from "./calc";
export { todayISO };

export const inr = (n: number, opts?: { sign?: boolean }) => {
  const v = Math.round(n * 100) / 100;
  const s = Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const sign = v < 0 ? "−" : opts?.sign && v > 0 ? "+" : "";
  return `${sign}₹${s}`;
};
export const qty = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export const fmtDate = (iso: string) => {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
export const fmtDateFull = (iso: string) => {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
export const fmtTime = (at: string) => (at.length > 10 ? at.slice(11, 16) : "");

export const METHOD_LABEL: Record<PayMethod, string> = { cash: "Cash", upi: "UPI", bank: "Bank", other: "Other" };

export const normalizePhone = (p: string) => {
  let d = p.replace(/\D/g, "");
  if (d.length === 10) d = "91" + d;
  return d;
};
export const waLink = (phone: string, message: string) =>
  `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(message)}`;

/* ---------------- WhatsApp message templates ---------------- */
const head = (s: Settings) => `*${s.shopName}*\n${s.address}\n📞 ${s.mobile}\n${"─".repeat(26)}`;

export function billMessage(s: Settings, c: Customer, b: Bill): string {
  const lines = [
    head(s),
    ``,
    `Namaste ${c.name} ji 🙏`,
    `Your milk & grocery bill is ready.`,
    ``,
    `🗓 Month: *${monthLabel(b.month)}*`,
    `🥛 Milk: ${b.milkLitres} L (${b.absentDays} absent) — ₹${b.milkAmount.toLocaleString("en-IN")}`,
    `🛒 Products — ₹${b.purchasesAmount.toLocaleString("en-IN")}`,
    b.othersAmount ? `➕ Other charges — ₹${b.othersAmount.toLocaleString("en-IN")}` : ``,
    ``,
    `Previous balance: ₹${b.previousBalance.toLocaleString("en-IN")}`,
    `Bill total: *₹${b.total.toLocaleString("en-IN")}*`,
    `Paid this month: ₹${b.paymentsAmount.toLocaleString("en-IN")}`,
    `*Pending: ₹${Math.max(0, b.pending).toLocaleString("en-IN")}*`,
    ``,
    `Pay by cash at the shop or UPI to ${s.mobile}.`,
    `Thank you for your continued trust! 🙏`,
  ];
  return lines.filter(Boolean).join("\n");
}

export function reminderMessage(s: Settings, c: Customer, pending: number, month: string): string {
  return [
    head(s), ``,
    `Namaste ${c.name} ji 🙏`,
    `A gentle reminder: your pending balance for ${monthLabel(month)} is *₹${pending.toLocaleString("en-IN")}*.`,
    `Kindly clear it at your convenience — at the shop or via UPI (${s.mobile}).`,
    `Thank you! 🙏`,
  ].join("\n");
}

export function receiptMessage(s: Settings, c: Customer, p: Payment, prev: number, remaining: number): string {
  return [
    head(s), ``,
    `Namaste ${c.name} ji 🙏`,
    `Payment received — thank you!`,
    ``,
    `💵 Amount: *₹${p.amount.toLocaleString("en-IN")}* (${METHOD_LABEL[p.method]}${p.ref ? ", Ref: " + p.ref : ""})`,
    `🗓 Date: ${fmtDateFull(p.date)}`,
    `Previous balance: ₹${prev.toLocaleString("en-IN")}`,
    `*Remaining balance: ₹${remaining.toLocaleString("en-IN")}*`,
    ``,
    `— ${s.shopName}`,
  ].join("\n");
}

export function statementMessage(s: Settings, c: Customer, from: string, to: string, opening: number, closing: number): string {
  return [
    head(s), ``,
    `Namaste ${c.name} ji 🙏`,
    `Your account statement (${fmtDateFull(from)} – ${fmtDateFull(to)}):`,
    ``,
    `Opening balance: ₹${opening.toLocaleString("en-IN")}`,
    `Closing balance: *₹${closing.toLocaleString("en-IN")}*`,
    ``,
    `For the detailed day-wise statement, please visit the shop. Thank you! 🙏`,
  ].join("\n");
}

/* ---------------- misc ---------------- */
export function downloadText(filename: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
