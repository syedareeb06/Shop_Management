/**
 * Shared input sanitization, spreadsheet formula-injection neutralization,
 * and safe external URL openers.
 */

// Strip ASCII control characters & directional override characters (Trojan Source / XSS hardening)
const CTRL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

export function cleanText(value: unknown, maxLen = 200): string {
  return String(value ?? "")
    .replace(CTRL_RE, "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function cleanMultiline(value: unknown, maxLen = 1000): string {
  return String(value ?? "")
    .replace(CTRL_RE, "")
    .trim()
    .slice(0, maxLen);
}

export function cleanPhone(value: unknown, maxLen = 15): string {
  return String(value ?? "").replace(/\D/g, "").slice(0, maxLen);
}

/** Prevent CSV / Excel formula injection (=, +, -, @, tab, CR) when exporting data. */
export function sanitizeSpreadsheetCell(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmedStart = value.replace(/^[\s\u00A0]+/, "");
  if (/^[=+\-@\t\r]/.test(trimmedStart)) {
    return `'${value}`;
  }
  return value;
}

/** Open trusted https external links cleanly with noopener,noreferrer. */
export function openSafeExternal(url: string): void {
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return;
    window.open(parsed.toString(), "_blank", "noopener,noreferrer");
  } catch {
    // ignore invalid URLs
  }
}
