import { useEffect, useRef, useState } from "react";
import { useApp } from "./lib/store";
import Login from "./pages/Login";
import Shell from "./pages/Shell";
import LoadingScreen from "./components/LoadingScreen";
import SwarmCursor from "./components/reactbits/SwarmCursor";
import Dashboard from "./pages/Dashboard";
import Customers from "./pages/Customers";
import CustomerProfile from "./pages/CustomerProfile";
import MilkPage from "./pages/Milk";
import Products from "./pages/Products";
import Transactions from "./pages/Transactions";
import Billing from "./pages/Billing";
import Staff from "./pages/Staff";
import Suppliers from "./pages/Suppliers";
import Expenses from "./pages/Expenses";
import CashBook from "./pages/CashBook";
import Reports from "./pages/Reports";
import CustomerPortal from "./pages/CustomerPortal";
import { WhatsAppPage, ExcelPage, AuditPage, SettingsPage } from "./pages/SystemPages";
import { EmptyState, Btn } from "./components/ui";
import { ShieldCheck } from "lucide-react";
import type { Role } from "./lib/types";
import { useCloud } from "./lib/cloud";
import { CloudGate, ConflictPanel } from "./components/CloudUI";

/** Route → minimum roles allowed. Customer role is handled separately (portal). */
const ROUTE_ROLES: Record<string, Role[]> = {
  dashboard: ["owner", "manager", "cashier", "milkstaff"],
  customers: ["owner", "manager", "cashier", "milkstaff"],
  customer: ["owner", "manager", "cashier", "milkstaff"],
  milk: ["owner", "manager", "cashier", "milkstaff"],
  products: ["owner", "manager", "cashier", "milkstaff"],
  sales: ["owner", "manager", "cashier"],
  billing: ["owner", "manager", "cashier"],
  staff: ["owner", "manager"],
  suppliers: ["owner", "manager"],
  expenses: ["owner", "manager"],
  cashbook: ["owner", "manager"],
  whatsapp: ["owner", "manager", "cashier"],
  reports: ["owner", "manager", "cashier"],
  excel: ["owner", "manager"],
  audit: ["owner", "manager"],
  settings: ["owner"],
};

export default function App() {
  const { route, sessionUserId, currentUser, nav } = useApp();
  const user = currentUser();
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const [booting, setBooting] = useState(() => !reduced);
  const [entering, setEntering] = useState(false);
  const prevUserId = useRef<string | null>(sessionUserId);
  const cloudPhase = useCloud((c) => c.phase);
  const cloudSync = useCloud((c) => c.sync);

  useEffect(() => {
    if (!booting) return;
    const id = setTimeout(() => setBooting(false), 680);
    return () => clearTimeout(id);
  }, [booting]);

  useEffect(() => {
    if (!reduced && !prevUserId.current && sessionUserId) {
      setEntering(true);
      const id = setTimeout(() => setEntering(false), 450);
      prevUserId.current = sessionUserId;
      return () => clearTimeout(id);
    }
    prevUserId.current = sessionUserId;
  }, [sessionUserId, reduced]);

  if (booting) return <><SwarmCursor /><LoadingScreen label="Initializing Bilal Dairy ledger…" /></>;

  // cloud configured but this device isn't connected yet → connect first
  if (cloudPhase === "starting" || cloudPhase === "connecting") return <><SwarmCursor /><CloudGate connecting /></>;
  if (cloudPhase === "signed-out") return <><SwarmCursor /><CloudGate connecting={false} /></>;
  if (cloudPhase === "ready" && cloudSync === "conflict") return <><SwarmCursor /><ConflictPanel /></>;

  if (entering) return <><SwarmCursor /><LoadingScreen label="Opening your workspace…" /></>;

  // not signed in → login (regardless of any stale route)
  if (!sessionUserId || !user) return <><SwarmCursor /><Login /></>;

  // customers get their isolated read-only portal only
  if (user.role === "customer") {
    return <><SwarmCursor /><CustomerPortal /></>;
  }

  // staff routes — enforce role map
  const allowed = ROUTE_ROLES[route];
  if (!allowed || !allowed.includes(user.role)) {
    return (
      <>
        <SwarmCursor />
        <Shell>
          <div className="max-w-md mx-auto mt-16">
            <EmptyState
              icon={ShieldCheck}
              title="You don't have access to this area"
              sub={`Your role (${user.role}) can't open this page. Ask the shop owner if you need it.`}
              action={<Btn onClick={() => nav("dashboard")}>Back to dashboard</Btn>}
            />
          </div>
        </Shell>
      </>
    );
  }

  const page = (() => {
    switch (route) {
      case "dashboard": return <Dashboard />;
      case "customers": return <Customers key={JSON.stringify(useApp.getState().params)} />;
      case "customer": return <CustomerProfile key={useApp.getState().params.id} />;
      case "milk": return <MilkPage key={JSON.stringify(useApp.getState().params)} />;
      case "products": return <Products key={JSON.stringify(useApp.getState().params)} />;
      case "sales": return <Transactions key={JSON.stringify(useApp.getState().params)} />;
      case "billing": return <Billing />;
      case "staff": return <Staff key={JSON.stringify(useApp.getState().params)} />;
      case "suppliers": return <Suppliers />;
      case "expenses": return <Expenses />;
      case "cashbook": return <CashBook />;
      case "reports": return <Reports key={JSON.stringify(useApp.getState().params)} />;
      case "whatsapp": return <WhatsAppPage />;
      case "excel": return <ExcelPage />;
      case "audit": return <AuditPage />;
      case "settings": return <SettingsPage />;
      default: return <Dashboard />;
    }
  })();

  return <><SwarmCursor /><Shell>{page}</Shell></>;
}
