/** ShopKhata domain model. All money values are in INR (number, 2dp-safe). Dates are ISO "YYYY-MM-DD". Months are "YYYY-MM". */

export type Role = "owner" | "manager" | "cashier" | "milkstaff" | "customer";
export type PayMethod = "cash" | "upi" | "bank" | "other";
export type Perm =
  | "customers.manage" | "customers.view"
  | "milk.edit" | "milk.view" | "rates.manage"
  | "products.manage" | "products.view"
  | "payments.record" | "purchases.record" | "charges.record"
  | "bills.manage" | "staff.manage" | "suppliers.manage"
  | "expenses.manage" | "cash.manage" | "reports.view"
  | "excel.io" | "audit.view" | "settings.manage" | "whatsapp.send";

export interface User {
  id: string;
  name: string;
  username: string;        // login id (mobile / email / username)
  password: string;        // demo store hashes in real deployment (Supabase Auth)
  role: Role;
  customerId?: string;     // set for role=customer
  active: boolean;
  createdAt: string;
}

export interface Customer {
  id: string;
  code: string;            // C-001
  name: string;
  mobile: string;
  address: string;
  active: boolean;
  loginEnabled: boolean;
  openingBalance: number;  // carried-over paper balance
  defaultMilkQty: number;  // recurring plan, litres/day
  notes: string;
  createdAt: string;
}

export interface AccessRequest {
  id: string;
  name: string;
  mobile: string;
  requestedAt: string;
  status: "pending" | "approved" | "rejected";
  linkedCustomerId?: string;
  decidedAt?: string;
}

export interface Category { id: string; name: string; }

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  unit: string;            // kg, L, pc, dozen, pack
  price: number;           // current selling price
  costPrice: number;
  stock: number;
  minStock: number;
  active: boolean;
  description: string;
}

export interface PriceChange { id: string; productId: string; date: string; oldPrice: number; newPrice: number; by: string; }
export interface StockMove { id: string; productId: string; date: string; type: "in" | "out" | "adjust"; qty: number; note: string; }

export interface MilkRate {
  id: string;
  startDate: string;
  endDate?: string;        // inclusive; undefined = open
  rate: number;            // per litre
  customerId?: string;     // undefined = shop default
}

export interface MilkEntry {
  id: string;
  customerId: string;
  date: string;
  qty: number;             // litres
  absent: boolean;
  rate: number;            // rate snapshot applied on the day
  amount: number;          // qty * rate snapshot
}

export interface Purchase {
  id: string;
  customerId: string;
  productId: string;
  productName: string;     // snapshot
  unit: string;            // snapshot
  qty: number;
  unitPrice: number;       // snapshot — historical integrity
  amount: number;
  date: string;
  by: string;
}

export interface OtherCharge { id: string; customerId: string; description: string; amount: number; date: string; note: string; by: string; }

export interface Payment {
  id: string;
  customerId: string;
  amount: number;
  method: PayMethod;
  date: string;
  ref: string;
  note: string;
  by: string;
}

export interface BillLineMilk { date: string; qty: number; rate: number; amount: number; }
export interface Bill {
  id: string;
  customerId: string;
  month: string;                       // YYYY-MM
  generatedAt: string;
  milkLitres: number;
  milkAmount: number;
  milkDays: BillLineMilk[];
  absentDays: number;
  purchases: { name: string; qty: number; unit: string; unitPrice: number; amount: number }[];
  purchasesAmount: number;
  others: { description: string; amount: number }[];
  othersAmount: number;
  previousBalance: number;
  payments: { date: string; amount: number; method: PayMethod }[];
  paymentsAmount: number;
  total: number;                       // prev + milk + purchases + others
  pending: number;                     // total - payments (at generation)
  status: "pending" | "partial" | "paid";
}

export interface Worker {
  id: string;
  code: string;
  name: string;
  mobile: string;
  role: string;
  joiningDate: string;
  monthlySalary: number;
  active: boolean;
  notes: string;
}
export interface Advance { id: string; workerId: string; date: string; amount: number; reason: string; method: PayMethod; by: string; }
export interface SalaryPayment { id: string; workerId: string; month: string; amount: number; date: string; method: PayMethod; by: string; }

export interface Supplier { id: string; code: string; name: string; mobile: string; address: string; products: string; openingBalance: number; notes: string; active: boolean; }
export interface SupplierPurchase {
  id: string;
  supplierId: string;
  date: string;
  description: string;
  amount: number;
  kind?: "milk" | "item";
  qty?: number;
  unit?: string;
  rate?: number;
  fat?: number;
  snf?: number;
  by: string;
}
export interface SupplierPayment { id: string; supplierId: string; date: string; amount: number; method: PayMethod; ref: string; by: string; }

/** Milk bought from a supplier / farmer, with quality readings and payment */
export interface MilkReceipt {
  id: string;
  date: string;
  shift: "morning" | "evening";
  supplierId: string;
  qty: number;        // litres received
  fat: number;        // fat %
  snf: number;        // SNF %
  water: number;      // added water %
  lrf: number;        // lactometer reading (LR / CLR)
  rate: number;       // ₹ per litre
  amount: number;     // value of milk received
  paid: number;       // money paid to the supplier for this lot
  method: PayMethod;
  note: string;
  by: string;
}

/** Counter / walk-in sales typed in by hand for a day (cash + online) */
export interface DailySale { id: string; date: string; cash: number; online: number; note: string; by: string; }

export interface Expense { id: string; date: string; category: string; description: string; amount: number; method: PayMethod; note: string; by: string; }

export interface CashClosing {
  id: string;
  date: string;
  opening: number;
  cashIn: number;
  cashOut: number;
  expected: number;
  actual: number;
  note: string;
  closedBy: string;
}

export interface AuditLog { id: string; at: string; user: string; role: Role; action: string; entity: string; entityId: string; detail: string; }

export interface Settings {
  shopName: string;
  ownerName: string;
  mobile: string;
  address: string;
  openingCash: number;          // fallback opening when no prior closing
  milkCostPerL: number;         // procurement cost, used in P&L
  currency: string;
}

export interface DB {
  v: number;
  users: User[];
  customers: Customer[];
  accessRequests: AccessRequest[];
  categories: Category[];
  products: Product[];
  priceHistory: PriceChange[];
  stockMoves: StockMove[];
  milkRates: MilkRate[];
  milkEntries: MilkEntry[];
  purchases: Purchase[];
  otherCharges: OtherCharge[];
  payments: Payment[];
  bills: Bill[];
  workers: Worker[];
  advances: Advance[];
  salaryPayments: SalaryPayment[];
  suppliers: Supplier[];
  supplierPurchases: SupplierPurchase[];
  supplierPayments: SupplierPayment[];
  expenses: Expense[];
  milkReceipts: MilkReceipt[];
  dailySales: DailySale[];
  closings: CashClosing[];
  audit: AuditLog[];
  settings: Settings;
}

/* ---------- derived / view models ---------- */

export interface MonthSummary {
  month: string;
  milkLitres: number;
  milkAmount: number;
  milkEntries: number;
  absentDays: number;
  purchasesAmount: number;
  othersAmount: number;
  chargesTotal: number;          // milk + purchases + others
  paymentsAmount: number;
  previousBalance: number;
  total: number;
  pending: number;
}

export interface LedgerRow {
  date: string;
  type: "opening" | "milk" | "purchase" | "charge" | "payment";
  description: string;
  debit: number;   // adds to customer's due
  credit: number;  // reduces customer's due
  balance: number;
}

export interface SalaryStatus {
  workerId: string;
  month: string;
  salary: number;
  advances: number;
  payable: number;
  paid: number;
  remaining: number;
  status: "pending" | "partial" | "paid";
}

export interface DayCash {
  date: string;
  opening: number;
  cashIn: number;
  upiIn: number;
  bankIn: number;
  cashOut: number;
  expected: number;
  manualCash: number;      // counter sales typed in for the day (included in cashIn)
  manualOnline: number;    // online sales typed in for the day (included in upiIn)
  closing?: CashClosing;
}
