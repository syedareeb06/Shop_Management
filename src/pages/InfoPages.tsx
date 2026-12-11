import {
  Milk, MapPin, Phone, MessageCircle, ShieldCheck, FileText, Store, ExternalLink,
  Truck, Package, CreditCard, Award, Clock, CheckCircle2, Info, ArrowRight,
} from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "../pages/Shell";
import { Card, CardHead, Btn, Badge } from "../components/ui";
import CrystalizedBall from "../components/reactbits/CrystalizedBall";
import OrbitImages from "../components/reactbits/OrbitImages";
import LogoLoop, { type LogoItem } from "../components/reactbits/LogoLoop";
import { waLink } from "../lib/format";

export const BILAL_DAIRY_MAPS_URL = "https://share.google/f5Yzz3WqJxcATmuxS";

const svgTile = (title: string, bg: string, fg: string, glyph: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#071912"/></linearGradient></defs>` +
      `<rect width="120" height="120" rx="26" fill="url(#g)" stroke="${fg}" stroke-opacity="0.35" stroke-width="2"/>` +
      `<text x="60" y="54" text-anchor="middle" font-size="34">${glyph}</text>` +
      `<text x="60" y="88" text-anchor="middle" fill="${fg}" font-family="system-ui,sans-serif" font-size="13" font-weight="700">${title}</text>` +
    `</svg>`
  )}`;

const ORBIT_TILES = [
  { src: svgTile("Fresh Milk", "#0f5132", "#a7f3d0", "🥛"), alt: "Fresh Daily Milk" },
  { src: svgTile("Paneer & Curd", "#1e3a5f", "#bae6fd", "🧀"), alt: "Paneer and Curd" },
  { src: svgTile("Dry Fruits", "#5c3d0c", "#fde68a", "🌰"), alt: "Dry Fruits" },
  { src: svgTile("Staples", "#1b4332", "#d8f3dc", "🌾"), alt: "Daily Staples" },
  { src: svgTile("Bakery", "#4a2511", "#fed7aa", "🍞"), alt: "Fresh Bakery" },
  { src: svgTile("Delivery", "#134e4a", "#99f6e4", "🚚"), alt: "Home Delivery" },
];

export function StoreHighlightsLoop({ theme }: { theme: "dark" | "light" }) {
  const pillCls =
    "inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-line dark:border-dline bg-card/90 dark:bg-dcard2/80 text-[12.5px] font-semibold text-ink dark:text-dink shadow-xs";

  const items: LogoItem[] = [
    { node: <span className={pillCls}><Milk size={14} className="text-pine-600 dark:text-emerald-300" /> Farm Fresh Milk</span>, title: "Farm Fresh Milk" },
    { node: <span className={pillCls}><CheckCircle2 size={14} className="text-cream-600 dark:text-cream-400" /> Fat, SNF &amp; LRF Tested</span>, title: "Quality Tested" },
    { node: <span className={pillCls}><Package size={14} className="text-info-600 dark:text-sky-300" /> General Store &amp; Staples</span>, title: "General Store" },
    { node: <span className={pillCls}><Truck size={14} className="text-ok-600 dark:text-emerald-300" /> Daily Morning Delivery</span>, title: "Daily Delivery" },
    { node: <span className={pillCls}><CreditCard size={14} className="text-pine-600 dark:text-emerald-300" /> Cash, UPI &amp; Monthly Khata</span>, title: "Flexible Payments" },
    { node: <span className={pillCls}><MessageCircle size={14} className="text-ok-600 dark:text-emerald-300" /> Instant WhatsApp Bills</span>, title: "WhatsApp Billing" },
    {
      node: <span className={pillCls}><MapPin size={14} className="text-bad-500 dark:text-red-300" /> BILAL DAIRY · Google Maps</span>,
      title: "View BILAL DAIRY on Google",
      href: BILAL_DAIRY_MAPS_URL,
    },
  ];

  return (
    <LogoLoop
      logos={items}
      speed={56}
      direction="left"
      logoHeight={34}
      gap={14}
      pauseOnHover
      fadeOut
      fadeOutColor={theme === "dark" ? "#0b110e" : "#f4f7f4"}
      scaleOnHover
      ariaLabel="Bilal Dairy highlights"
    />
  );
}

export function AboutSection({ onOpenTerms }: { onOpenTerms?: () => void }) {
  const db = useDb();
  const { theme } = useApp();
  const dark = theme === "dark";
  const mobileDigits = (db.settings.mobile || "").replace(/\D/g, "");

  return (
    <div className="space-y-4">
      <div className="grid lg:grid-cols-5 gap-4 items-stretch">
        <Card className="lg:col-span-3 p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge tone="pine"><Store size={11} /> Official Store Profile</Badge>
              <Badge tone="cream"><Award size={11} /> Quality Tested Daily</Badge>
            </div>
            <h2 className="font-display font-bold text-[22px] sm:text-[26px] tracking-tight">
              {db.settings.shopName || "Bilal Dairy & General Store"}
            </h2>
            <p className="text-[13.5px] text-inksoft dark:text-dmute mt-2 leading-relaxed">
              Your neighborhood destination for fresh daily milk, dairy essentials, dry fruits, and everyday groceries.
              Every delivery, supplier quality test (Fat, SNF, Water %, LRF), monthly bill, and khata payment is tracked cleanly in ShopKhata for complete transparency with our customers.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-2.5 mt-5">
            <div className="rounded-[12px] border border-line dark:border-dline p-3 bg-paper/50 dark:bg-dcard2/40">
              <p className="text-[11px] font-bold uppercase tracking-wider text-mute dark:text-dmute flex items-center gap-1.5">
                <Milk size={12} className="text-pine-600 dark:text-emerald-300" /> Milk Supply
              </p>
              <p className="text-[13px] font-semibold mt-1">Daily Doorstep &amp; Counter</p>
            </div>
            <div className="rounded-[12px] border border-line dark:border-dline p-3 bg-paper/50 dark:bg-dcard2/40">
              <p className="text-[11px] font-bold uppercase tracking-wider text-mute dark:text-dmute flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-cream-600 dark:text-cream-400" /> Rate Integrity
              </p>
              <p className="text-[13px] font-semibold mt-1">Date-Locked Fair Pricing</p>
            </div>
            <div className="rounded-[12px] border border-line dark:border-dline p-3 bg-paper/50 dark:bg-dcard2/40">
              <p className="text-[11px] font-bold uppercase tracking-wider text-mute dark:text-dmute flex items-center gap-1.5">
                <Clock size={12} className="text-info-600 dark:text-sky-300" /> Transparent Ledger
              </p>
              <p className="text-[13px] font-semibold mt-1">Monthly Bills &amp; Portal</p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-line dark:border-dline">
            <StoreHighlightsLoop theme={theme} />
          </div>
        </Card>

        <Card className="lg:col-span-2 p-4 flex flex-col items-center justify-center min-h-[270px] bg-gradient-to-br from-pine-950/90 via-pine-900/80 to-pine-950 text-white border-pine-800/60 overflow-hidden">
          <div className="w-full max-w-[270px]">
            <OrbitImages
              images={ORBIT_TILES}
              shape="ellipse"
              radiusX={112}
              radiusY={72}
              baseWidth={270}
              itemSize={56}
              duration={18}
              showPath
              pathColor="rgba(167, 243, 208, 0.25)"
              pathWidth={1.5}
              depth={0.55}
              centerContent={
                <CrystalizedBall
                  preset={dark ? "aurora" : "solar"}
                  color="#34d399"
                  theme="dark"
                  size={104}
                  speed={0.85}
                />
              }
            />
          </div>
          <p className="text-[11.5px] text-pine-200 mt-1 text-center">Fresh dairy, pantry staples &amp; transparent billing</p>
        </Card>
      </div>

      <Card>
        <CardHead
          title="Contact &amp; Store Location"
          sub="Reach Bilal Dairy directly or open our verified Google Business listing"
          right={
            <a
              href={BILAL_DAIRY_MAPS_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-pine-700 hover:bg-pine-600 text-white text-xs font-semibold transition-colors"
            >
              <MapPin size={13} /> Open BILAL DAIRY on Google <ExternalLink size={12} />
            </a>
          }
        />
        <div className="px-4 pb-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[13px]">
          <div className="rounded-[12px] border border-line dark:border-dline p-3.5">
            <p className="text-[11px] uppercase tracking-wider font-bold text-mute dark:text-dmute">Business Name</p>
            <p className="font-semibold mt-1">{db.settings.shopName || "Bilal Dairy & General Store"}</p>
            <p className="text-xs text-mute dark:text-dmute mt-0.5">Prop. {db.settings.ownerName || "Bilal Ahmed"}</p>
          </div>
          <div className="rounded-[12px] border border-line dark:border-dline p-3.5">
            <p className="text-[11px] uppercase tracking-wider font-bold text-mute dark:text-dmute">Phone / WhatsApp</p>
            <p className="font-semibold mt-1 num">{db.settings.mobile || "Not set yet — update in Settings"}</p>
            {mobileDigits.length >= 10 && (
              <div className="flex gap-2 mt-2">
                <a href={`tel:${mobileDigits}`} className="inline-flex items-center gap-1 text-xs font-semibold text-pine-700 dark:text-emerald-300 hover:underline">
                  <Phone size={12} /> Call
                </a>
                <a href={waLink(mobileDigits, `Assalamu Alaikum, contacting ${db.settings.shopName}.`)} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs font-semibold text-ok-600 dark:text-emerald-300 hover:underline">
                  <MessageCircle size={12} /> WhatsApp
                </a>
              </div>
            )}
          </div>
          <div className="rounded-[12px] border border-line dark:border-dline p-3.5">
            <p className="text-[11px] uppercase tracking-wider font-bold text-mute dark:text-dmute">Store Address</p>
            <p className="font-medium mt-1 leading-snug">{db.settings.address || "Check our Google listing link for directions"}</p>
          </div>
          <div className="rounded-[12px] border border-line dark:border-dline p-3.5 flex flex-col justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-bold text-mute dark:text-dmute">Google Business Link</p>
              <a
                href={BILAL_DAIRY_MAPS_URL}
                target="_blank"
                rel="noreferrer noopener"
                className="text-xs font-mono text-pine-700 dark:text-emerald-300 hover:underline break-all mt-1 inline-block"
              >
                {BILAL_DAIRY_MAPS_URL}
              </a>
            </div>
            {onOpenTerms && (
              <button onClick={onOpenTerms} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-pine-700 dark:text-pine-300 hover:underline cursor-pointer">
                <FileText size={12} /> Read Terms &amp; Conditions <ArrowRight size={11} />
              </button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

export function TermsSection({ onOpenAbout }: { onOpenAbout?: () => void }) {
  const db = useDb();
  const sections = [
    {
      title: "1. Daily Milk Delivery & Attendance",
      body: `Daily milk quantities for ${db.settings.shopName} are recorded in litres (` + "`0.5`, `1`, `1.5`, `2`" + ` or ` + "`A`" + ` for absent). Changes or corrections for recent days can be entered by authorized dairy staff (up to 2 days prior) or by the shop owner/manager.`,
    },
    {
      title: "2. Pricing, Special Rates & Historical Protection",
      body: "Milk entries are billed at the active per-litre rate applicable on the date of delivery. Any customer-specific exception rates take effect from their configured start date without altering previously billed entries.",
    },
    {
      title: "3. Credit Ledger (Khata) & Monthly Billing",
      body: "Monthly statements combine opening balance, daily milk charges, grocery/general store purchases, and agreed delivery or packing charges, minus payments received during or after the billing cycle.",
    },
    {
      title: "4. Payments, Receipts & Cash Reconciliation",
      body: "Payments are accepted via Cash, UPI, or Bank Transfer. Customers may receive monthly bill summaries and payment reminders via WhatsApp, and can verify balances anytime via read-only customer portal access.",
    },
    {
      title: "5. Supplier Milk Quality Standards",
      body: "Incoming supplier milk lots are logged by shift with Fat %, SNF %, Water %, and LRF lactometer readings to maintain consistent milk quality.",
    },
    {
      title: "6. Contact & Store Disputes",
      body: "For any billing clarification, portal access request, or delivery update, please contact Bilal Dairy directly in-store or via our Google Business listing.",
    },
  ];

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line dark:border-dline">
        <div>
          <Badge tone="info"><FileText size={11} /> Store Policy &amp; Terms</Badge>
          <h2 className="font-display font-bold text-xl mt-2">Terms &amp; Conditions — {db.settings.shopName}</h2>
          <p className="text-xs text-mute dark:text-dmute mt-0.5">Clear rules for milk supply, credit khata, monthly billing, and customer portal access.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={BILAL_DAIRY_MAPS_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-line dark:border-dline text-xs font-semibold hover:bg-pine-50 dark:hover:bg-dcard2 transition-colors"
          >
            <MapPin size={13} className="text-pine-600 dark:text-emerald-300" /> BILAL DAIRY on Google <ExternalLink size={11} />
          </a>
          {onOpenAbout && (
            <Btn size="sm" variant="outline" onClick={onOpenAbout}>
              <Info size={13} /> About &amp; Contact
            </Btn>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-3.5 mt-4">
        {sections.map((s) => (
          <div key={s.title} className="rounded-[12px] border border-line dark:border-dline p-4 bg-paper/45 dark:bg-dcard2/35">
            <h3 className="font-display font-semibold text-[14px] text-ink dark:text-dink">{s.title}</h3>
            <p className="text-[12.5px] text-inksoft dark:text-dmute mt-1.5 leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function AboutPage() {
  const { nav } = useApp();
  return (
    <div>
      <PageHead title="About Bilal Dairy" sub="Store profile, services, Google Business link, and contact details">
        <Btn size="sm" variant="outline" onClick={() => nav("terms")}><FileText size={14} /> Terms &amp; Conditions</Btn>
        <Btn size="sm" onClick={() => nav("dashboard")}>Back to Dashboard</Btn>
      </PageHead>
      <AboutSection onOpenTerms={() => nav("terms")} />
    </div>
  );
}

export function TermsPage() {
  const { nav } = useApp();
  return (
    <div>
      <PageHead title="Terms & Conditions" sub="Billing, daily milk sheet, quality standards, and store terms">
        <Btn size="sm" variant="outline" onClick={() => nav("about")}><Info size={14} /> About &amp; Contact</Btn>
        <Btn size="sm" onClick={() => nav("dashboard")}>Back to Dashboard</Btn>
      </PageHead>
      <TermsSection onOpenAbout={() => nav("about")} />
    </div>
  );
}
