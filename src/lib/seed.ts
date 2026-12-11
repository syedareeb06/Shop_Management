import type { DB, MilkRate } from "./types";
import { monthNow, todayISO } from "./calc";

export function buildSeed(): DB {
  const t = todayISO();
  const m0 = monthNow();

  const users: DB["users"] = [
    { id: "u1", name: "Bilal Ahmed", username: "bilal", password: "", role: "owner", active: true, createdAt: t },
  ];

  const categories: DB["categories"] = [
    { id: "cat1", name: "Dairy & Eggs" },
    { id: "cat2", name: "Staples" },
    { id: "cat3", name: "Dry Fruits" },
    { id: "cat4", name: "Packaged Food" },
    { id: "cat5", name: "Bakery" },
    { id: "cat6", name: "Household" },
    { id: "cat7", name: "Beverages" },
  ];

  const milkRates: MilkRate[] = [
    { id: "r1", startDate: `${m0}-01`, rate: 60 },
  ];

  return {
    v: 1,
    users,
    customers: [],
    categories,
    products: [],
    priceHistory: [],
    stockMoves: [],
    milkRates,
    milkEntries: [],
    purchases: [],
    otherCharges: [],
    payments: [],
    bills: [],
    workers: [],
    advances: [],
    salaryPayments: [],
    suppliers: [],
    supplierPurchases: [],
    supplierPayments: [],
    expenses: [],
    milkReceipts: [],
    dailySales: [],
    closings: [],
    audit: [],
    settings: {
      shopName: "Bilal Dairy & General Store",
      ownerName: "Bilal Ahmed",
      mobile: "",
      address: "",
      openingCash: 0,
      milkCostPerL: 0,
      currency: "₹",
    },
  };
}

export const OLD_DEFAULT_SHOP_NAME = "Gupta Dairy & General Store";

/** Make any saved / restored / downloaded database safe to use: fill collections added in newer versions and apply the Bilal Dairy rename. */
export function normalizeDb(d: Partial<DB>): DB {
  const raw = { ...buildSeed(), ...d } as DB & { accessRequests?: unknown };
  delete raw.accessRequests;
  if (Array.isArray(raw.users)) {
    raw.users = raw.users.filter((u: any) => u && u.role !== "customer");
  }
  if (Array.isArray(raw.customers)) {
    raw.customers = raw.customers.map((c: any) => {
      if (!c || !("loginEnabled" in c)) return c;
      const { loginEnabled: _drop, ...rest } = c;
      return rest;
    });
  }
  if (raw.settings?.shopName === OLD_DEFAULT_SHOP_NAME) raw.settings = { ...raw.settings, shopName: "Bilal Dairy & General Store" };
  return raw;
}
