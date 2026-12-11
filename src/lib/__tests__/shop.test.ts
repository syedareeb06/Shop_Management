import { describe, it, expect } from "vitest";
import { hashPassword, isHashedPassword, verifyPassword, checkLoginRateLimit, recordLoginFailure, clearLoginFailures } from "../auth";
import { cleanText, cleanPhone, sanitizeSpreadsheetCell } from "../sanitize";
import { buildSeed, normalizeDb } from "../seed";
import {
  customerBalance,
  supplierBalance,
  dayCash,
  canEditMilkDate,
  rateForDate,
  todayISO,
  shiftDate,
} from "../calc";
import { LANG_OPTIONS, tr } from "../i18n";

describe("password security (auth.ts)", () => {
  it("hashes passwords with unique salts using PBKDF2", async () => {
    const h1 = await hashPassword("MyShopPass99");
    const h2 = await hashPassword("MyShopPass99");
    expect(isHashedPassword(h1)).toBe(true);
    expect(h1).not.toBe(h2);
    expect(h1).not.toContain("MyShopPass99");
  });

  it("verifies valid and invalid hashed passwords", async () => {
    const stored = await hashPassword("Bilal@2026");
    expect(await verifyPassword("Bilal@2026", stored)).toEqual({ ok: true, needsUpgrade: false });
    expect(await verifyPassword("WrongPass", stored)).toEqual({ ok: false, needsUpgrade: false });
    expect(await verifyPassword("", stored)).toEqual({ ok: false, needsUpgrade: false });
  });

  it("flags legacy plaintext passwords for immediate upgrade on login", async () => {
    expect(await verifyPassword("legacy123", "legacy123")).toEqual({ ok: true, needsUpgrade: true });
    expect(await verifyPassword("wrong", "legacy123")).toEqual({ ok: false, needsUpgrade: false });
  });
});

describe("fresh shop seed (seed.ts)", () => {
  it("contains zero demo customers and no hardcoded plaintext passwords", () => {
    const db = buildSeed();
    expect(db.settings.shopName).toBe("Bilal Dairy & General Store");
    expect(db.customers).toHaveLength(0);
    expect(db.users).toHaveLength(1);
    expect(db.users[0].role).toBe("owner");
    expect(db.users[0].password).toBe("");
    expect(JSON.stringify(db)).not.toContain("admin123");
  });
});

describe("shop ledger math & permissions (calc.ts)", () => {
  it("resolves customer exception rate vs shop rate cleanly", () => {
    const rates = [
      { id: "r1", startDate: "2026-12-01", rate: 60 },
      { id: "r2", startDate: "2026-12-05", rate: 55, customerId: "c1" },
    ];
    expect(rateForDate(rates, "2026-12-04", "c1")).toBe(60);
    expect(rateForDate(rates, "2026-12-05", "c1")).toBe(55);
    expect(rateForDate(rates, "2026-12-05", "c2")).toBe(60);
  });

  it("computes customerBalance across milk, purchases, charges, and payments", () => {
    const db = buildSeed();
    db.customers.push({
      id: "c1",
      code: "C-001",
      name: "Azhar",
      mobile: "9999999999",
      address: "",
      active: true,
      openingBalance: 100,
      defaultMilkQty: 2,
      notes: "",
      createdAt: "2026-12-01",
    });
    db.milkEntries.push(
      { id: "m1", customerId: "c1", date: "2026-12-01", qty: 2, absent: false, rate: 60, amount: 120 },
      { id: "m2", customerId: "c1", date: "2026-12-02", qty: 0, absent: true, rate: 60, amount: 0 }
    );
    db.purchases.push({
      id: "p1",
      customerId: "c1",
      date: "2026-12-02",
      productId: "pr1",
      productName: "Curd",
      qty: 1,
      unit: "kg",
      unitPrice: 80,
      amount: 80,
      by: "bilal",
    });
    db.otherCharges.push({ id: "o1", customerId: "c1", date: "2026-12-02", description: "Bottle", amount: 20, note: "", by: "bilal" });
    db.payments.push({ id: "pay1", customerId: "c1", date: "2026-12-02", amount: 150, method: "cash", ref: "", note: "", by: "bilal" });
    expect(customerBalance(db, "c1")).toBe(170);
  });

  it("computes supplierBalance across purchases, milkReceipts with fat/snf, and payments", () => {
    const db = buildSeed();
    db.suppliers.push({
      id: "s1",
      code: "S-001",
      name: "Kareem Farm",
      mobile: "9888888888",
      address: "",
      products: "Milk",
      openingBalance: 500,
      notes: "",
      active: true,
    });
    db.supplierPurchases.push({
      id: "sp1",
      supplierId: "s1",
      date: "2026-12-10",
      description: "Milk (morning) — 20 L (Fat 6.2% · SNF 8.5%)",
      amount: 1100,
      kind: "milk",
      qty: 20,
      unit: "L",
      rate: 55,
      fat: 6.2,
      snf: 8.5,
      by: "bilal",
    });
    db.milkReceipts.push({
      id: "mr1",
      date: "2026-12-11",
      shift: "evening",
      supplierId: "s1",
      qty: 10,
      fat: 6.0,
      snf: 8.4,
      water: 0,
      lrf: 28,
      rate: 50,
      amount: 500,
      paid: 200,
      method: "cash",
      note: "",
      by: "bilal",
    });
    db.supplierPayments.push({ id: "pay1", supplierId: "s1", date: "2026-12-11", amount: 600, method: "upi", ref: "", by: "bilal" });
    expect(supplierBalance(db, "s1")).toBe(1300);
  });

  it("calculates dayCash including manual daily counter sales and cash milk payouts", () => {
    const db = buildSeed();
    const d = "2026-12-11";
    db.settings.openingCash = 1000;
    db.payments.push({ id: "p1", customerId: "c1", date: d, amount: 400, method: "cash", ref: "", note: "", by: "bilal" });
    db.dailySales.push({ id: "ds1", date: d, cash: 300, online: 250, note: "", by: "bilal" });
    db.expenses.push({ id: "e1", date: d, category: "Ice", description: "", amount: 150, method: "cash", note: "", by: "bilal" });
    const res = dayCash(db, d);
    expect(res.opening).toBe(1000);
    expect(res.cashIn).toBe(700);
    expect(res.upiIn).toBe(250);
    expect(res.cashOut).toBe(150);
    expect(res.expected).toBe(1550);
  });

  it("enforces role permissions and 2-day milk editing window", () => {
    const today = todayISO();
    expect(canEditMilkDate("owner", shiftDate(today, -10))).toBe(true);
    expect(canEditMilkDate("milkstaff", today)).toBe(true);
    expect(canEditMilkDate("milkstaff", shiftDate(today, -2))).toBe(true);
    expect(canEditMilkDate("milkstaff", shiftDate(today, -3))).toBe(false);
    expect(canEditMilkDate("milkstaff", shiftDate(today, 1))).toBe(false);
    expect(canEditMilkDate(undefined, today)).toBe(false);
  });

  it("strips legacy customer logins and accessRequests on normalizeDb", () => {
    const legacy = {
      ...buildSeed(),
      accessRequests: [{ id: "r1", name: "Test", mobile: "9999999999", requestedAt: "2026-12-01", status: "pending" }],
      users: [
        { id: "u1", name: "Bilal Ahmed", username: "bilal", password: "", role: "owner" as const, active: true, createdAt: "2026-12-01" },
        { id: "u2", name: "Old Cust", username: "9999999999", password: "123", role: "customer" as any, active: true, createdAt: "2026-12-01" },
      ],
    };
    const cleaned = normalizeDb(legacy as any);
    expect("accessRequests" in cleaned).toBe(false);
    expect(cleaned.users).toHaveLength(1);
    expect(cleaned.users[0].role).toBe("owner");
  });
});

describe("input sanitization & login rate limiting", () => {
  it("strips control characters, bidi overrides, and oversized strings", () => {
    expect(cleanText("  Bilal\u0000\u202EDairy\nStore  ")).toBe("BilalDairy Store");
    expect(cleanPhone("+91 (987) 654-3210")).toBe("919876543210");
  });

  it("neutralizes spreadsheet formula injection in exports", () => {
    expect(sanitizeSpreadsheetCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell("+1234")).toBe("'+1234");
    expect(sanitizeSpreadsheetCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(sanitizeSpreadsheetCell("Normal Milk Name")).toBe("Normal Milk Name");
    expect(sanitizeSpreadsheetCell(125)).toBe(125);
  });

  it("enforces exponential cooldown after 5 failed logins and clears on success", () => {
    const bucket = "test_rl_bucket";
    clearLoginFailures(bucket);
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i++) {
      expect(recordLoginFailure(bucket, t0).locked).toBe(false);
    }
    const fifth = recordLoginFailure(bucket, t0);
    expect(fifth.locked).toBe(true);
    expect(fifth.remainingSeconds).toBe(30);
    expect(checkLoginRateLimit(bucket, t0 + 10_000).blocked).toBe(true);
    clearLoginFailures(bucket);
    expect(checkLoginRateLimit(bucket, t0 + 10_000).blocked).toBe(false);
  });
});

describe("multi-language support (i18n.ts)", () => {
  it("provides English, Hinglish, Hindi, Urdu, and Telugu translations", () => {
    expect(LANG_OPTIONS.map((o) => o.code)).toEqual(["en", "hinglish", "hi", "ur", "te"]);
    expect(tr("en", "Dashboard")).toBe("Dashboard");
    expect(tr("hinglish", "Milk Book")).toBe("Doodh Khata");
    expect(tr("hi", "Milk Book")).toBe("दूध खाता");
    expect(tr("ur", "Milk Book")).toBe("دودھ کھاتہ");
    expect(tr("te", "Milk Book")).toBe("పాల ఖాతా");
  });
});
