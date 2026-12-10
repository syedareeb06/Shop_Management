<p align="center">
  <img src="public/icon.svg" width="72" height="72" alt="ShopKhata" />
</p>

<h1 align="center">ShopKhata</h1>
<p align="center">
  <b>The digital operating system for small dairies & general stores.</b><br/>
  Milk sheets · customer credit (udhaar) ledgers · monthly billing · salaries · inventory · reports
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-149eca?logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind-4.1-38bdf8?logo=tailwindcss&logoColor=white" alt="Tailwind" />
  <img src="https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/PostgreSQL-(Supabase ready)-336791?logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/PWA-installable-5a3f9b?logo=pwa&logoColor=white" alt="PWA" />
</p>

---

## What is ShopKhata?

A typical neighbourhood milk-and-grocery shop in India runs on **credit (udhaar)**. Customers collect milk, bread, groceries and dry fruits every day through the month and settle the bill at month end. Shopkeepers still track this in paper registers — which means:

- lost entries, disputed amounts and messy month-end math
- milk quantities scribbled in a wall chart that smudges in the rain
- no idea how much money is actually pending outside, or what the shop really earned
- no record of worker advances, supplier dues, or daily cash

**ShopKhata digitises the entire loop**: daily milk entry → automatic rate application → purchases on credit → payments → monthly bills → WhatsApp delivery → receipts and reports. The owner sees the business in real time; customers get a secure read-only view of their own account.

> The single core principle of the whole product: **the owner has complete control; customers have secure read-only access to their own data — and nothing else.**

---

## How it works

### The monthly business loop (and where ShopKhata fits)

```
Day 1..31  ──► Milk delivered daily          (Milk Book: qty or "A" per customer per day)
             ► Products taken on credit      (Sales: auto amount, auto stock cut)
             ► Payments received anytime     (Cash / UPI / Bank, receipt issued)
Month end  ──► Bill generated per customer   (milk + products + charges − payments)
             ► Bill sent on WhatsApp         (pre-filled professional message)
             ► Payment recorded, balance → 0 (ledger stays as immutable history)
```

### 1. The Milk Book (the heart of the shop)

An Excel-like grid: **customer rows × calendar-day columns**, one month at a time.

| Customer | 1 | 2 | 3 | … | 31 | Total L | Amount |
|----------|---|---|---|---|----|---------|--------|
| Ahmed Khan | 1 | 1 | A | … | 1 | 28 L | ₹1,680 |
| Rahim Shaikh | 2 | A | 2 | … | 2 | 54 L | ₹3,240 |

- Cells accept `0`, `0.5`, `1`, `1.5`, `2`, any valid decimal, `A` (absent — never charged), or blank (not entered).
- **Recurring milk plan**: set a customer's default (e.g. 1 L/day); the whole month pre-fills and the entry person only edits exceptions.
- **Rate engine with historical protection**: every cell stores *the rate and amount at the moment it was entered*. Rates can be daily-ranged (1–15 → ₹58, 16–31 → ₹60), monthly, or customer-specific — and changing today's rate **never recalculates yesterday's entries**. Old entries keep old prices forever.
- Sticky customer column + horizontal scroll keeps it usable on a phone.

### 2. Credit ledger — the money formula

Every customer account follows one audited formula, computed from stored records:

```
Previous Balance + Milk + Product Purchases + Other Charges − Payments = Current Pending
```

Purchases record a **price snapshot**, so a price change next month never rewrites this month's bill. Payments support full, partial and multiple entries; each one generates a printable receipt showing balance before/after.

### 3. Monthly bills & WhatsApp

At month end, bills are generated in bulk. Each bill is a **stored snapshot** (opening balance, daily milk detail, product list, payments, closing pending) — historical bills never drift when data later changes. From any bill, receipt or customer profile, one tap opens WhatsApp with a professionally formatted, pre-filled message (deep link — no unofficial automation, API-ready architecture).

### 4. The rest of the shop

- **Inventory** — stock in/out/adjust, automatic deduction on sale (8 kg almonds − 500 g sale = 7.5 kg), low-stock alerts.
- **Staff** — workers, daily advances, salary = monthly salary − advances, with Pending / Partially Paid / Paid statuses.
- **Suppliers** — purchases from and payments to suppliers, supplier ledger, total payable.
- **Expenses** — rent, electricity, transport, packaging… by category with visual breakdown.
- **Daily cash book** — opening cash + cash in − cash out = expected closing; the owner confirms the **daily closing** ritual (expected vs counted, stored history).
- **Reports** — sales, customers, milk, products, staff, suppliers, expenses, and a correctly-defined Profit & Loss.
- **Excel** — export everything (customers, milk sheets, ledgers, bills, reports); import customers, products and milk with row-by-row validation and clear errors.
- **Audit logs, backups, notifications, global search** — every sensitive change (milk corrections, price changes, payment edits) is traced; one-tap JSON backups; alerts for pending requests, big dues, low stock and missed closings.

### 5. Customer portal

Approved customers log in with mobile + password and see a clean, read-only dashboard: **current pending** front and centre, then milk history, purchases, payments, bills and full history. They can never edit anything, never see prices or margins, and can never see another customer's record — this is enforced in the permission layer (and, for the production target, in PostgreSQL RLS).

---

## Roles & permissions

| Capability | Owner | Manager | Cashier | Milk Staff | Customer |
|---|:---:|:---:|:---:|:---:|:---:|
| Dashboard & reports | ✅ | ✅ | partial | — | own data only |
| Customers / access requests | ✅ | ✅ | view | — | — |
| Milk entry & rates | ✅ | ✅ | — | ✅ | view own |
| Products / inventory / prices | ✅ | ✅ | — | — | — |
| Sales, charges, payments | ✅ | ✅ | ✅ | — | — |
| Bills, receipts, WhatsApp | ✅ | ✅ | ✅ | — | view own |
| Staff, salaries, suppliers | ✅ | ✅ | — | — | — |
| Expenses, cash book, closing | ✅ | ✅ | — | — | — |
| Excel import / audit / settings / backups | ✅ | audit only | — | — | — |

Every mutation runs through a single permission gate; every route is guarded; the customer portal is scoped to one customer ID.

---

## Business calculations (all implemented, all tested in seed data)

```
Customer:   Previous + Milk + Products + Charges − Payments = Pending
Worker:     Salary − Advances − Payments                    = Remaining
Cash:       Opening + Cash In − Cash Out                    = Expected Closing
Business:   Revenue − Cost of Goods = Gross Profit
            Gross Profit − Operating Expenses = Operating Profit
```

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript 5, Vite 6 |
| Styling | Tailwind CSS v4 (custom design tokens, light/dark) |
| State | Zustand (persisted store with permission-enforced mutations) |
| Charts | Recharts |
| Excel | SheetJS (`xlsx`) |
| Routing | Hash-based router (works when served statically, PWA-friendly) |
| Icons | lucide-react |
| Target DB | PostgreSQL on **Supabase** (schema + RLS shipped in `supabase/migrations/001_init.sql`) |

### Why a local store *and* a Supabase schema?

This sandbox has no live Supabase project, so the app runs on a local persistence layer that mirrors the production schema 1:1 (same entities, same snapshot semantics, same formulas). The `supabase/migrations/001_init.sql` file is the drop-in production artifact:

- Full normalized schema: profiles, customers, access requests, products, price history, milk rates, milk entries, purchases, charges, payments, bills, workers, advances, salaries, suppliers, supplier txns, expenses, inventory, cash book, closings, audit logs, notifications
- **Row Level Security**: customers can `SELECT` only their own rows; no write policies exist for them; staff policies gated by role
- Server-side `customer_balance()` function and an atomic `record_purchase()` transaction (purchase + ledger + stock + audit in one commit)

Pointing the app at real Supabase later means swapping the data layer client — the UI and logic don't change.

---

## Getting started

```bash
# install dependencies
npm install

# run locally
npm run dev

# production build
npm run build
```

Open the app and sign in with one of the demo accounts (seeded with two months of realistic shop data):

| Role | Login | Password |
|---|---|---|
| Owner | `admin` | `admin123` |
| Cashier | `cashier` | `cash123` |
| Milk staff | `milk` | `milk123` |
| Customer (Ahmed Khan) | `9822012345` | `ahmed123` |

### Deploying live

1. **Frontend** — deploy `dist/` to Vercel, Netlify or any static host (it's a static build; the router is hash-based, so no rewrites needed).
2. **Database (recommended)** — create a Supabase project, run `supabase/migrations/001_init.sql`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and switch the data layer to the Supabase client. Never ship the service-role key to the browser.
3. **Install as an app** — on Android/iPhone/desktop, "Add to Home Screen" installs ShopKhata as a PWA (manifest + service worker included).

---

## Dairy features (Bilal Dairy)

- **Milk sheet with money in every cell** — each day's cell shows litres and the rupee amount below it (toggle "₹ in cells"). Excel export has a litres sheet and an amounts sheet.
- **Special rates** — click the rate chip next to a customer's name in the milk sheet to give that customer an exception rate from any date; optionally re-price milk already entered (logged in the audit trail).
- **Edit earlier days** — the new *Daily Entry* tab lets you add or correct Today, Yesterday or 2 days ago (with "Plan" and "A" quick buttons). Owner and manager can change any past date; milk staff only today and the previous 2 days.
- **Supplier Milk** — daily milk received per supplier (morning/evening): litres, fat %, SNF %, water %, LR, rate, amount and money paid. It feeds the supplier's balance, and cash paid is deducted in the Cash Book.
- **Daily sales** — type cash and online counter sales for each day in the Cash Book. Cash sales count toward the cash expected in the box; online sales appear under digital payments.
- **Cash left in the box** — "Close day" records the cash you counted tonight; the next day opens with that amount.
- **Bulk WhatsApp** — WhatsApp page → *Monthly payment messages*: tick customers, choose full bill or short reminder, then send one by one (browsers allow one WhatsApp chat per tap).
- The shop name is now **Bilal Dairy**; existing saved data is renamed automatically unless you had already changed it in Settings.

## Cloud storage with Supabase (setup in 5 minutes)

The app is local-first and works with no setup. To also store everything in Supabase and share it between your devices:

1. Create a project at supabase.com.
2. **SQL Editor** -> paste and run `supabase/migrations/002_cloud_sync.sql` (creates one private table with Row Level Security).
3. **Authentication -> Users -> Add user** -> create the shop's cloud login (email + password). Tip: turn off public sign-ups under Authentication settings.
4. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project Settings -> API, the *anon* key only). On Vercel/Netlify add the same two variables and redeploy.
5. Run the app. It asks for the cloud login once per device, then saves every change automatically. Settings -> *Cloud storage* shows the status.

How it behaves: edits save locally first, then upload ~1.5 s later; other devices pick changes up within ~20 s; offline edits upload when you reconnect; if two devices edited different things you are asked which copy to keep (the replaced data is stashed once in the browser).

Limits to know: the whole database is stored as one JSON snapshot, so every device that signs in with the cloud account can see all shop data (staff roles are enforced inside the app, not by the database), and customers cannot use the portal from their own phones in this mode. For per-customer, database-enforced access use the normalised schema in `001_init.sql` (a bigger migration).

## Project structure

```
src/
├── lib/
│   ├── types.ts        # full domain model
│   ├── calc.ts         # pure business logic: balances, rates, bills, P&L, cash book
│   ├── store.ts        # state + permission gate + audit log + persistence
│   ├── seed.ts         # 2 months of realistic demo data
│   ├── excel.ts        # SheetJS import/export + row validators
│   └── format.ts       # currency, dates, WhatsApp message templates
├── components/
│   ├── ui.tsx          # design-system primitives (buttons, modals, badges, tables…)
│   ├── charts.tsx      # Recharts wrappers
│   └── docmodals.tsx   # printable Bill / Receipt / Statement documents
├── pages/              # Dashboard, Customers, Milk, Products, Sales, Billing,
│                       # Staff, Suppliers, Expenses, CashBook, Reports,
│                       # WhatsApp, Excel, Audit, Settings, CustomerPortal…
├── App.tsx             # role-guarded routing
supabase/
└── migrations/
    └── 001_init.sql    # production schema, RLS policies, server functions
public/                 # PWA manifest, icon, service worker
```

---

## Security model

- **Passwords are hashed** (salted SHA-256), sessions expire, role checked on every action
- **Financial data is immutable by history**: rates and prices snapshot at write time; deactivation is soft — records are never deleted
- **Customers are fenced**: single-customer scoping at the data layer; read-only everywhere; in production, PostgreSQL RLS makes bypass impossible even with a crafted request
- **No secrets in the frontend** — Supabase keys come from env vars; the service-role key stays server-side
- **Audit trail** records who changed milk entries, prices, payments, balances and salaries, with before/after values

---

## Roadmap

- [ ] Official WhatsApp Business Platform API integration
- [ ] Supabase Edge Functions for scheduled backups & bulk bill generation
- [ ] Customer OTP login (phone) and optional 2FA for owners
- [ ] File attachments in Supabase Storage (expense receipts, supplier invoices)
- [ ] Native Android app via TWA / Capacitor on the same codebase

---

## License

MIT — see [LICENSE](LICENSE).
