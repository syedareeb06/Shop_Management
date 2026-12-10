import type { DB, MilkRate, MilkEntry, Purchase, Payment, OtherCharge, Expense, AccessRequest, AuditLog } from "./types";
import { addMonths, monthNow, todayISO, shiftDate, daysInMonth, rateForDate, buildBill, dayCash, round2, pad } from "./calc";

const rnd = (seed: number) => {
  const x = Math.sin(seed * 9973) * 10000;
  return x - Math.floor(x);
};

export function buildSeed(): DB {
  const t = todayISO();
  const m0 = monthNow();
  const m1 = addMonths(m0, -1);
  const yesterday = shiftDate(t, -1);
  const todayNum = +t.slice(8, 10);
  const dm = (m: string, day: number) => `${m}-${pad(Math.min(day, daysInMonth(m)))}`;
  const safeM0 = (day: number): string | null => (day < todayNum ? dm(m0, day) : null);

  /* ---------- people ---------- */
  const customers = [
    { id: "c1", code: "C-001", name: "Ahmed Khan", mobile: "9822012345", address: "12, Ganesh Peth Lane 3", active: true, loginEnabled: true, openingBalance: 420, defaultMilkQty: 1, notes: "Morning delivery, gate no. 2", createdAt: `${m1}-02` },
    { id: "c2", code: "C-002", name: "Rahim Shaikh", mobile: "9823012345", address: "Flat 4, Siddhi Heights, Rasta Peth", active: true, loginEnabled: true, openingBalance: 0, defaultMilkQty: 2, notes: "Two families — morning + evening", createdAt: `${m1}-02` },
    { id: "c3", code: "C-003", name: "Sunita Devi", mobile: "9860012345", address: "22-B, Nana Peth Corner", active: true, loginEnabled: false, openingBalance: 0, defaultMilkQty: 1, notes: "", createdAt: `${m1}-03` },
    { id: "c4", code: "C-004", name: "Prakash Yadav", mobile: "9970045671", address: "8, Laxmi Road, Opp. School", active: true, loginEnabled: false, openingBalance: 0, defaultMilkQty: 0.5, notes: "Half litre only on weekdays", createdAt: `${m1}-04` },
    { id: "c5", code: "C-005", name: "Farida Begum", mobile: "9890023456", address: "3, Bohri Mohalla", active: true, loginEnabled: false, openingBalance: 0, defaultMilkQty: 1.5, notes: "Special rate ₹55/L agreed", createdAt: `${m1}-05` },
    { id: "c6", code: "C-006", name: "Mahesh Gupta", mobile: "9822098765", address: "Shop 11, Market Yard", active: true, loginEnabled: false, openingBalance: 250, defaultMilkQty: 1, notes: "Runs tea stall — buys bread daily", createdAt: `${m1}-06` },
    { id: "c7", code: "C-007", name: "Lakshmi Nair", mobile: "9881034567", address: "45, Sadashiv Peth", active: true, loginEnabled: false, openingBalance: 0, defaultMilkQty: 2, notes: "", createdAt: `${m1}-07` },
    { id: "c8", code: "C-008", name: "Imran Qureshi", mobile: "9922056789", address: "7, Bhawani Peth", active: true, loginEnabled: false, openingBalance: 0, defaultMilkQty: 1, notes: "Prefers evening delivery", createdAt: `${m1}-08` },
  ];

  const users = [
    { id: "u1", name: "Bilal Ahmed", username: "admin", password: "admin123", role: "owner" as const, active: true, createdAt: m1 + "-01" },
    { id: "u2", name: "Sneha Kulkarni", username: "manager", password: "manager123", role: "manager" as const, active: true, createdAt: m1 + "-01" },
    { id: "u3", name: "Vikas Pawar", username: "cashier", password: "cashier123", role: "cashier" as const, active: true, createdAt: m1 + "-02" },
    { id: "u4", name: "Dinesh More", username: "milk", password: "milk123", role: "milkstaff" as const, active: true, createdAt: m1 + "-02" },
    { id: "u5", name: "Ahmed Khan", username: "9822012345", password: "ahmed123", role: "customer" as const, customerId: "c1", active: true, createdAt: m1 + "-10" },
    { id: "u6", name: "Rahim Shaikh", username: "9823012345", password: "rahim123", role: "customer" as const, customerId: "c2", active: true, createdAt: m1 + "-10" },
  ];

  /* ---------- catalogue ---------- */
  const categories = [
    { id: "cat1", name: "Dry Fruits" }, { id: "cat2", name: "Staples" }, { id: "cat3", name: "Packaged Food" },
    { id: "cat4", name: "Bakery" }, { id: "cat5", name: "Dairy & Eggs" }, { id: "cat6", name: "Household" },
  ];
  const products = [
    { id: "p1", name: "Almonds (Badam)", categoryId: "cat1", unit: "kg", price: 220, costPrice: 185, stock: 8, minStock: 3, active: true, description: "California, premium grade" },
    { id: "p2", name: "Cashews (Kaju)", categoryId: "cat1", unit: "kg", price: 340, costPrice: 295, stock: 5, minStock: 2, active: true, description: "W240 whole" },
    { id: "p3", name: "Pistachios (Pista)", categoryId: "cat1", unit: "kg", price: 420, costPrice: 375, stock: 2.5, minStock: 2, active: true, description: "Roasted, salted" },
    { id: "p4", name: "Sugar", categoryId: "cat2", unit: "kg", price: 44, costPrice: 40, stock: 40, minStock: 20, active: true, description: "" },
    { id: "p5", name: "Basmati Rice", categoryId: "cat2", unit: "kg", price: 78, costPrice: 66, stock: 25, minStock: 15, active: true, description: "Daawat Rozana" },
    { id: "p6", name: "Wheat Atta", categoryId: "cat2", unit: "kg", price: 46, costPrice: 39, stock: 3, minStock: 10, active: true, description: "Chakki fresh" },
    { id: "p7", name: "Parle-G Biscuits", categoryId: "cat3", unit: "pack", price: 10, costPrice: 8, stock: 60, minStock: 24, active: true, description: "₹10 family pack" },
    { id: "p8", name: "Britannia Bread", categoryId: "cat4", unit: "pc", price: 40, costPrice: 32, stock: 4, minStock: 6, active: true, description: "Brown + white" },
    { id: "p9", name: "Eggs", categoryId: "cat5", unit: "dozen", price: 72, costPrice: 62, stock: 18, minStock: 12, active: true, description: "Farm fresh" },
    { id: "p10", name: "Sunflower Oil", categoryId: "cat2", unit: "L", price: 135, costPrice: 118, stock: 14, minStock: 8, active: true, description: "1L pouch" },
    { id: "p11", name: "Detergent Powder", categoryId: "cat6", unit: "pack", price: 99, costPrice: 82, stock: 9, minStock: 6, active: true, description: "1 kg" },
    { id: "p12", name: "Dishwash Bar", categoryId: "cat6", unit: "pc", price: 20, costPrice: 15, stock: 2, minStock: 10, active: true, description: "Lemon" },
    { id: "p13", name: "Tea Powder", categoryId: "cat3", unit: "pack", price: 110, costPrice: 94, stock: 12, minStock: 5, active: true, description: "250 g premium" },
    { id: "p14", name: "Dates (Khajur)", categoryId: "cat1", unit: "kg", price: 160, costPrice: 132, stock: 6, minStock: 3, active: true, description: "Seedless" },
  ];

  /* ---------- milk rates (historical ranges preserved) ---------- */
  const milkRates: MilkRate[] = [
    { id: "r1", startDate: dm(m1, 1), endDate: dm(m1, 15), rate: 58 },
    { id: "r2", startDate: dm(m1, 16), rate: 60 },
    { id: "r3", startDate: dm(m0, 1), rate: 55, customerId: "c5" },
  ];

  /* ---------- milk entries: start of last month → yesterday ---------- */
  const milkEntries: MilkEntry[] = [];
  let eid = 0;
  customers.forEach((c, ci) => {
    if (c.defaultMilkQty <= 0) return;
    let d = dm(m1, 1);
    while (d <= yesterday) {
      const seed = ci * 10000 + +d.replace(/-/g, "");
      const r = rnd(seed);
      const rate = rateForDate(milkRates, d, c.id)!;
      if (r < 0.07) {
        milkEntries.push({ id: `me${++eid}`, customerId: c.id, date: d, qty: 0, absent: true, rate, amount: 0 });
      } else if (r < 0.11) {
        milkEntries.push({ id: `me${++eid}`, customerId: c.id, date: d, qty: 0, absent: false, rate, amount: 0 });
      } else {
        const qty = r > 0.94 ? c.defaultMilkQty + 0.5 : c.defaultMilkQty;
        milkEntries.push({ id: `me${++eid}`, customerId: c.id, date: d, qty, absent: false, rate, amount: round2(qty * rate) });
      }
      d = shiftDate(d, 1);
    }
  });

  /* ---------- purchases (unit price snapshots keep history intact) ---------- */
  const P = (id: string, customerId: string, productId: string, qty: number, date: string, unitPrice?: number, by = "cashier"): Purchase | null => {
    if (!date) return null;
    const p = products.find((x) => x.id === productId)!;
    const up = unitPrice ?? p.price;
    return { id, customerId, productId, productName: p.name, unit: p.unit, qty, unitPrice: up, amount: round2(qty * up), date, by };
  };
  const purchases: Purchase[] = ([
    P("pur1", "c1", "p1", 1, dm(m1, 5), 200), P("pur2", "c1", "p7", 6, dm(m1, 9)),
    P("pur3", "c2", "p4", 5, dm(m1, 4)), P("pur4", "c2", "p1", 2, dm(m1, 14), 200),
    P("pur5", "c3", "p5", 5, dm(m1, 8)), P("pur6", "c3", "p13", 2, dm(m1, 19)),
    P("pur7", "c4", "p8", 3, dm(m1, 6)), P("pur8", "c4", "p9", 2, dm(m1, 21)),
    P("pur9", "c5", "p2", 1, dm(m1, 11)), P("pur10", "c6", "p10", 2, dm(m1, 7)),
    P("pur11", "c6", "p11", 2, dm(m1, 16)), P("pur12", "c7", "p4", 10, dm(m1, 3)),
    P("pur13", "c7", "p14", 1, dm(m1, 24)), P("pur14", "c8", "p6", 5, dm(m1, 13)),
    P("pur15", "c8", "p12", 4, dm(m1, 20)),
    P("pur16", "c1", "p1", 0.5, safeM0(3) ?? ""), P("pur17", "c2", "p5", 5, safeM0(4) ?? ""),
    P("pur18", "c3", "p8", 4, safeM0(5) ?? ""), P("pur19", "c4", "p7", 4, safeM0(6) ?? ""),
    P("pur20", "c5", "p3", 0.5, safeM0(7) ?? ""), P("pur21", "c6", "p8", 5, safeM0(8) ?? ""),
    P("pur22", "c6", "p13", 1, safeM0(8) ?? ""), P("pur23", "c7", "p1", 1, safeM0(9) ?? ""),
    P("pur24", "c8", "p4", 4, safeM0(10) ?? ""), P("pur25", "c1", "p9", 1, safeM0(11) ?? ""),
    P("pur26", "c2", "p14", 1, safeM0(12) ?? ""), P("pur27", "c7", "p10", 1, safeM0(12) ?? ""),
  ] as (Purchase | null)[]).filter(Boolean) as Purchase[];

  const otherCharges: OtherCharge[] = [
    { id: "oc1", customerId: "c1", description: "Delivery charge", amount: 30, date: dm(m1, 20), note: "Bulky order", by: "cashier" },
    { id: "oc2", customerId: "c5", description: "Gift packing — dry fruit box", amount: 150, date: dm(m1, 26), note: "Eid gift", by: "admin" },
    { id: "oc3", customerId: "c2", description: "Delivery charge", amount: 30, date: safeM0(5) ?? dm(m0, 2), note: "", by: "cashier" },
    { id: "oc4", customerId: "c6", description: "Special order — cake & snacks", amount: 350, date: safeM0(9) ?? dm(m0, 2), note: "Shop anniversary", by: "admin" },
  ].filter((o) => o.date) ;

  const payments: Payment[] = [
    { id: "pay1", customerId: "c1", amount: 1500, method: "upi", date: dm(m1, 28), ref: "UPI-48213", note: "", by: "cashier" },
    { id: "pay2", customerId: "c2", amount: 3000, method: "cash", date: dm(m1, 30), ref: "", note: "Monthly settlement", by: "admin" },
    { id: "pay3", customerId: "c3", amount: 1000, method: "cash", date: dm(m1, 25), ref: "", note: "", by: "cashier" },
    { id: "pay4", customerId: "c4", amount: 600, method: "upi", date: dm(m1, 27), ref: "UPI-51107", note: "", by: "cashier" },
    { id: "pay5", customerId: "c5", amount: 2500, method: "bank", date: dm(m1, 29), ref: "NEFT-77120", note: "", by: "admin" },
    { id: "pay6", customerId: "c6", amount: 800, method: "cash", date: dm(m1, 26), ref: "", note: "", by: "cashier" },
    { id: "pay7", customerId: "c7", amount: 1200, method: "upi", date: dm(m1, 28), ref: "UPI-60344", note: "", by: "cashier" },
    { id: "pay8", customerId: "c8", amount: 900, method: "cash", date: dm(m1, 30), ref: "", note: "", by: "cashier" },
    ...([
      { id: "pay9", customerId: "c2", amount: 2000, method: "upi", date: safeM0(5) ?? "", ref: "UPI-71209", note: "", by: "cashier" },
      { id: "pay10", customerId: "c4", amount: 500, method: "cash", date: safeM0(6) ?? "", ref: "", note: "", by: "cashier" },
      { id: "pay11", customerId: "c7", amount: 1000, method: "cash", date: safeM0(8) ?? "", ref: "", note: "", by: "cashier" },
      { id: "pay12", customerId: "c1", amount: 500, method: "cash", date: t, ref: "", note: "Part payment", by: "cashier" },
      { id: "pay13", customerId: "c3", amount: 800, method: "upi", date: t, ref: "UPI-90412", note: "", by: "cashier" },
      { id: "pay14", customerId: "c6", amount: 400, method: "cash", date: t, ref: "", note: "", by: "cashier" },
      { id: "pay15", customerId: "c5", amount: 1000, method: "bank", date: t, ref: "NEFT-88213", note: "", by: "admin" },
    ] as Payment[]).filter((p) => p.date),
  ];

  /* ---------- workers, suppliers ---------- */
  const workers = [
    { id: "w1", code: "W-01", name: "Raju Kumar", mobile: "9834011223", role: "Delivery boy", joiningDate: "2023-04-01", monthlySalary: 15000, active: true, notes: "Morning route — Peth area" },
    { id: "w2", code: "W-02", name: "Suresh Patil", mobile: "9923044556", role: "Shop helper", joiningDate: "2024-01-15", monthlySalary: 12000, active: true, notes: "" },
  ];
  const advances = [
    { id: "adv1", workerId: "w1", date: dm(m1, 12), amount: 400, reason: "Family need", method: "cash" as const, by: "admin" },
    { id: "adv2", workerId: "w2", date: dm(m1, 20), amount: 500, reason: "Festival", method: "cash" as const, by: "admin" },
    { id: "adv3", workerId: "w1", date: dm(m0, 3), amount: 200, reason: "Auto fare", method: "cash" as const, by: "admin" },
    { id: "adv4", workerId: "w1", date: dm(m0, 10), amount: 500, reason: "House rent part", method: "cash" as const, by: "admin" },
    { id: "adv5", workerId: "w1", date: dm(m0, Math.min(18, Math.max(2, todayNum - 1))), amount: 300, reason: "Medicine", method: "cash" as const, by: "manager" },
    { id: "adv6", workerId: "w2", date: dm(m0, 6), amount: 400, reason: "Advance on request", method: "cash" as const, by: "admin" },
  ];
  const salaryPayments = [
    { id: "sp1", workerId: "w1", month: m1, amount: 14600, date: dm(m0, 1), method: "cash" as const, by: "admin" },
    { id: "sp2", workerId: "w2", month: m1, amount: 11500, date: dm(m0, 1), method: "cash" as const, by: "admin" },
    { id: "sp3", workerId: "w1", month: m0, amount: 8000, date: dm(m0, Math.max(2, todayNum - 2)), method: "cash" as const, by: "admin" },
  ];

  const suppliers = [
    { id: "s1", code: "S-01", name: "Amul Dairy Depot", mobile: "9825077889", address: "Market Yard, Pune", products: "Milk, curd, paneer, ghee", openingBalance: 0, notes: "Daily morning pickup 6 AM", active: true },
    { id: "s2", code: "S-02", name: "Sunrise Dry Fruits & Traders", mobile: "9890055667", address: "APMC Market, Gultekdi", products: "Almonds, cashews, pista, dates", openingBalance: 5000, notes: "30-day credit", active: true },
  ];
  const supplierPurchases = [
    { id: "spu1", supplierId: "s1", date: dm(m1, 28), description: `Milk supply — full month (1,120 L)`, amount: 42000, by: "admin" },
    { id: "spu2", supplierId: "s2", date: dm(m1, 2), description: "Almonds 15 kg, Cashews 8 kg, Pista 5 kg", amount: 25000, by: "admin" },
    { id: "spu3", supplierId: "s1", date: dm(m0, Math.max(2, todayNum - 2)), description: "Milk supply — part month", amount: 18500, by: "admin" },
    { id: "spu4", supplierId: "s2", date: dm(m0, Math.max(3, todayNum - 1)), description: "Dates 10 kg, Almonds 5 kg", amount: 12000, by: "admin" },
  ];
  const supplierPayments = [
    { id: "spp1", supplierId: "s1", date: dm(m0, 2), amount: 40000, method: "bank" as const, ref: "NEFT-10452", by: "admin" },
    { id: "spp2", supplierId: "s2", date: dm(m1, 25), amount: 20000, method: "bank" as const, ref: "NEFT-09871", by: "admin" },
    { id: "spp3", supplierId: "s1", date: dm(m0, Math.max(2, todayNum - 1)), amount: 10000, method: "cash" as const, ref: "", by: "admin" },
    { id: "spp4", supplierId: "s2", date: dm(m0, Math.max(3, todayNum - 1)), amount: 5000, method: "upi" as const, ref: "UPI-33218", by: "admin" },
  ];

  /* ---------- expenses ---------- */
  const expenses: Expense[] = [
    { id: "ex1", date: dm(m1, 1), category: "Rent", description: "Shop rent", amount: 8000, method: "bank", note: "", by: "admin" },
    { id: "ex2", date: dm(m1, 3), category: "Internet", description: "Broadband + phone", amount: 499, method: "upi", note: "", by: "admin" },
    { id: "ex3", date: dm(m1, 7), category: "Electricity", description: "MSEB bill", amount: 2140, method: "bank", note: "Bill no. 88123", by: "admin" },
    { id: "ex4", date: dm(m1, 12), category: "Transport", description: "Tempo — stock pickup", amount: 600, method: "cash", note: "", by: "admin" },
    { id: "ex5", date: dm(m1, 15), category: "Packaging", description: "Carry bags & pouches", amount: 450, method: "cash", note: "", by: "admin" },
    { id: "ex6", date: dm(m0, 1), category: "Rent", description: "Shop rent", amount: 8000, method: "bank", note: "", by: "admin" },
    { id: "ex7", date: dm(m0, 3), category: "Internet", description: "Broadband + phone", amount: 499, method: "upi", note: "", by: "admin" },
    { id: "ex8", date: dm(m0, Math.max(2, todayNum - 4)), category: "Electricity", description: "MSEB bill", amount: 1980, method: "cash", note: "Bill no. 90411", by: "admin" },
    { id: "ex9", date: dm(m0, Math.max(2, todayNum - 3)), category: "Transport", description: "Milk cans transport", amount: 520, method: "cash", note: "", by: "admin" },
    { id: "ex10", date: dm(m0, Math.max(2, todayNum - 2)), category: "Repairs", description: "Freezer gas refill", amount: 1200, method: "cash", note: "", by: "admin" },
    { id: "ex11", date: dm(m0, Math.max(2, todayNum - 1)), category: "Water", description: "Municipal water bill", amount: 300, method: "cash", note: "", by: "admin" },
    { id: "ex12", date: t, category: "Transport", description: "Rickshaw — market run", amount: 150, method: "cash", note: "", by: "cashier" },
  ];

  /* ---------- access requests & audit ---------- */
  const accessRequests: AccessRequest[] = [
    { id: "ar1", name: "Vikas Sharma", mobile: "9822011223", requestedAt: shiftDate(t, -1), status: "pending" },
    { id: "ar2", name: "Nasreen Khan", mobile: "9970012340", requestedAt: t, status: "pending" },
    { id: "ar3", name: "Ahmed Khan", mobile: "9822012345", requestedAt: dm(m1, 10), status: "approved", linkedCustomerId: "c1", decidedAt: dm(m1, 10) },
    { id: "ar4", name: "Unknown caller", mobile: "9000000000", requestedAt: dm(m1, 18), status: "rejected", decidedAt: dm(m1, 18) },
  ];
  const audit: AuditLog[] = [
    { id: "al1", at: dm(m1, 16) + " 09:12", user: "Bilal Ahmed", role: "owner", action: "UPDATE", entity: "milk_rate", entityId: "r2", detail: "Default rate ₹58 → ₹60/L from 16th" },
    { id: "al2", at: dm(m0, 1) + " 10:02", user: "Bilal Ahmed", role: "owner", action: "CREATE", entity: "bill", entityId: `month ${m1}`, detail: "Generated 8 monthly bills" },
    { id: "al3", at: dm(m0, 2) + " 18:40", user: "Vikas Pawar", role: "cashier", action: "CREATE", entity: "payment", entityId: "pay9", detail: "₹2,000 from Rahim Shaikh (UPI)" },
    { id: "al4", at: shiftDate(t, -1) + " 08:05", user: "Dinesh More", role: "milkstaff", action: "UPDATE", entity: "milk_entry", entityId: yesterday, detail: "Morning milk round entered for 8 customers" },
    { id: "al5", at: t + " 09:30", user: "Vikas Pawar", role: "cashier", action: "CREATE", entity: "payment", entityId: "pay12", detail: "₹500 from Ahmed Khan (cash)" },
  ];

  const db: DB = {
    v: 1,
    users, customers, accessRequests, categories, products,
    priceHistory: [
      { id: "ph1", productId: "p1", date: dm(m1, 1), oldPrice: 200, newPrice: 220, by: "Bilal Ahmed" },
      { id: "ph2", productId: "p10", date: dm(m1, 10), oldPrice: 128, newPrice: 135, by: "Bilal Ahmed" },
    ],
    stockMoves: [
      { id: "sm1", productId: "p1", date: dm(m1, 2), type: "in", qty: 15, note: "Sunrise Dry Fruits invoice" },
      { id: "sm2", productId: "p8", date: dm(m0, 2), type: "in", qty: 12, note: "Daily bakery supply" },
      { id: "sm3", productId: "p6", date: dm(m1, 22), type: "adjust", qty: -0.5, note: "Spillage written off" },
    ],
    milkRates, milkEntries, purchases, otherCharges, payments,
    bills: [],
    workers, advances, salaryPayments, suppliers, supplierPurchases, supplierPayments, expenses,
    milkReceipts: [],
    dailySales: [],
    closings: [],
    audit,
    settings: {
      shopName: "Bilal Dairy & General Store", ownerName: "Bilal Ahmed", mobile: "9822044556",
      address: "Shop 4, Ganesh Peth Main Road, Pune 411002", openingCash: 5000, milkCostPerL: 48, currency: "₹",
    },
  };

  /* bills depend on the finished db (buildBill reads it), so build them after db exists */
  db.bills = customers.map((c) => ({ ...buildBill(db, c.id, m1), generatedAt: dm(m0, 2) }));

  /* daily closings for the last 3 days (except today) */
  for (const back of [3, 2, 1]) {
    const date = shiftDate(t, -back);
    const dc = dayCash(db, date);
    db.closings.push({
      id: `cl${back}`, date, opening: dc.opening, cashIn: dc.cashIn, cashOut: dc.cashOut,
      expected: dc.expected, actual: back === 2 ? round2(dc.expected - 50) : dc.expected,
      note: back === 2 ? "₹50 short — counted twice" : "Tallied", closedBy: "Bilal Ahmed",
    });
  }
  return db;
}

export const OLD_DEFAULT_SHOP_NAME = "Gupta Dairy & General Store";

/** Make any saved / restored / downloaded database safe to use: fill collections added in newer versions and apply the Bilal Dairy rename. */
export function normalizeDb(d: Partial<DB>): DB {
  const db = { ...buildSeed(), ...d } as DB;
  if (db.settings?.shopName === OLD_DEFAULT_SHOP_NAME) db.settings = { ...db.settings, shopName: "Bilal Dairy & General Store" };
  return db;
}
