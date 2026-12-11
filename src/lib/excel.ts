import * as XLSX from "xlsx";
import type { DB } from "./types";
import { daysInMonth, milkForMonth, monthLabel, pad } from "./calc";
import { sanitizeSpreadsheetCell } from "./sanitize";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB cap to guard against oversized/ReDoS files
const MAX_IMPORT_ROWS = 5000;

/** Export one or more sheets of flat row objects to an .xlsx file (formula-injection safe). */
export function exportXLSX(filename: string, sheets: { name: string; rows: Record<string, unknown>[] }[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const safeRows = s.rows.length
      ? s.rows.map((r) =>
          Object.fromEntries(Object.entries(r).map(([k, v]) => [k, sanitizeSpreadsheetCell(v)]))
        )
      : [{ Note: "No data" }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    const colWidths = Object.keys(safeRows[0] ?? { Note: "" }).map((k) => ({
      wch: Math.max(k.length + 2, ...safeRows.map((r) => String(r[k] ?? "").length + 2)),
    }));
    ws["!cols"] = colWidths;
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}

/** Read the first sheet of an uploaded .xlsx/.xls/.csv into row objects. */
export function importXLSX(file: File): Promise<Record<string, unknown>[]> {
  if (file.size > MAX_IMPORT_BYTES) {
    return Promise.reject(new Error("File is too large (max 5 MB allowed)."));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const wb = XLSX.read(reader.result, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });
        if (rows.length > MAX_IMPORT_ROWS) {
          reject(new Error(`Spreadsheet has too many rows (max ${MAX_IMPORT_ROWS} per import).`));
          return;
        }
        resolve(rows);
      } catch {
        reject(new Error("Could not read this file. Please upload a valid .xlsx, .xls or .csv file."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsArrayBuffer(file);
  });
}

/* ---------- import validation ---------- */
export interface ImportResult<T> { ok: T[]; errors: string[]; }

export function validateCustomers(rows: Record<string, unknown>[]): ImportResult<{ name: string; mobile: string; address: string; openingBalance: number; defaultMilkQty: number }> {
  const ok: ImportResult<any>["ok"] = [];
  const errors: string[] = [];
  rows.forEach((r, i) => {
    const line = i + 2;
    const name = String(r["Name"] ?? r["name"] ?? "").trim();
    const mobile = String(r["Mobile"] ?? r["mobile"] ?? "").trim();
    if (!name) { errors.push(`Row ${line}: missing Name`); return; }
    if (!/^\d{10}$/.test(mobile.replace(/\D/g, "").slice(-10))) { errors.push(`Row ${line}: "${name}" needs a 10-digit mobile`); return; }
    ok.push({
      name,
      mobile: mobile.replace(/\D/g, "").slice(-10),
      address: String(r["Address"] ?? r["address"] ?? "").trim(),
      openingBalance: Number(r["Opening Balance"] ?? 0) || 0,
      defaultMilkQty: Number(r["Default Milk Qty"] ?? 0) || 0,
    });
  });
  return { ok, errors };
}

export function validateProducts(rows: Record<string, unknown>[]): ImportResult<{ name: string; unit: string; price: number; costPrice: number; stock: number; minStock: number; category: string }> {
  const ok: any[] = [];
  const errors: string[] = [];
  rows.forEach((r, i) => {
    const line = i + 2;
    const name = String(r["Name"] ?? r["name"] ?? "").trim();
    const price = Number(r["Price"] ?? r["price"] ?? NaN);
    if (!name) { errors.push(`Row ${line}: missing Name`); return; }
    if (!isFinite(price) || price <= 0) { errors.push(`Row ${line}: "${name}" needs a valid Price`); return; }
    ok.push({
      name,
      unit: String(r["Unit"] ?? r["unit"] ?? "pc").trim() || "pc",
      price,
      costPrice: Number(r["Cost Price"] ?? 0) || 0,
      stock: Number(r["Stock"] ?? 0) || 0,
      minStock: Number(r["Min Stock"] ?? 0) || 0,
      category: String(r["Category"] ?? r["category"] ?? "General").trim() || "General",
    });
  });
  return { ok, errors };
}

export function validateMilk(rows: Record<string, unknown>[]): ImportResult<{ customerName: string; date: string; value: string }> {
  const ok: any[] = [];
  const errors: string[] = [];
  rows.forEach((r, i) => {
    const line = i + 2;
    const name = String(r["Customer"] ?? r["customer"] ?? "").trim();
    const rawDate = r["Date"] ?? r["date"];
    const value = String(r["Qty"] ?? r["qty"] ?? r["Litres"] ?? "").trim();
    if (!name) { errors.push(`Row ${line}: missing Customer`); return; }
    let date = "";
    if (rawDate instanceof Date) date = rawDate.toISOString().slice(0, 10);
    else {
      const s = String(rawDate ?? "").trim();
      const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      const m2 = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (m) date = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
      else if (m2) date = `${m2[3]}-${m2[2].padStart(2, "0")}-${m2[1].padStart(2, "0")}`;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { errors.push(`Row ${line}: invalid date "${rawDate}" for ${name}`); return; }
    if (value === "" || value === "A" || value === "a" || value === "0" || (isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 25)) {
      ok.push({ customerName: name, date, value: value === "" ? "0" : value });
    } else {
      errors.push(`Row ${line}: qty "${value}" must be a number, 0 or A`);
    }
  });
  return { ok, errors };
}

/** Build milk attendance workbook sheets (Litres, cell-wise Amounts in INR, and Combined Litres + INR). */
export function buildMilkSheets(db: DB, month: string, list?: DB["customers"]) {
  const days = daysInMonth(month);
  const customers = (list ?? db.customers.filter((c) => c.active || db.milkEntries.some((e) => e.customerId === c.id && e.date.startsWith(month))))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const rowsFor = (mode: "qty" | "amount" | "combined") =>
    customers.map((c) => {
      const m = milkForMonth(db.milkEntries, db.milkRates, c.id, month);
      const map = new Map(db.milkEntries.filter((e) => e.customerId === c.id && e.date.startsWith(month)).map((e) => [e.date, e]));
      const dayCols = Object.fromEntries(Array.from({ length: days }, (_, i) => {
        const e = map.get(`${month}-${pad(i + 1)}`);
        if (!e) return [String(i + 1), ""];
        if (mode === "qty") return [String(i + 1), e.absent ? "A" : e.qty];
        if (mode === "amount") return [String(i + 1), !e.absent ? e.amount : ""];
        return [String(i + 1), e.absent ? "A" : e.qty === 0 ? "0" : `${e.qty} L (₹${e.amount})`];
      }));
      return {
        Customer: c.name,
        Code: c.code,
        ...dayCols,
        "Total L": m.litres,
        "Amount (₹)": m.amount,
      };
    });

  return [
    { name: `Litres — ${monthLabel(month)}`, rows: rowsFor("qty") },
    { name: "Amounts (₹)", rows: rowsFor("amount") },
    { name: "Litres + Money", rows: rowsFor("combined") },
  ];
}
