import { useMemo, useState } from "react";
import { Plus, Pencil, Download, PackageOpen, History as HistoryIcon, Boxes, AlertTriangle, Tag } from "lucide-react";
import { useApp, useDb } from "../lib/store";
import { PageHead } from "./Shell";
import { Btn, Card, CardHead, Badge, Tabs, SearchBox, Modal, Field, TableWrap, Avatar, Pagination, Confirm } from "../components/ui";
import { inr, qty, fmtDateFull } from "../lib/format";
import { inventoryValue, lowStock } from "../lib/calc";
import { exportXLSX } from "../lib/excel";
import type { Product } from "../lib/types";

function ProductForm({ open, onClose, editing }: { open: boolean; onClose: () => void; editing?: Product }) {
  const db = useDb();
  const saveProduct = useApp((s) => s.saveProduct);
  const [f, setF] = useState({
    name: editing?.name ?? "", categoryId: editing?.categoryId ?? db.categories[0]?.id ?? "", unit: editing?.unit ?? "kg",
    price: editing?.price ?? 0, costPrice: editing?.costPrice ?? 0, stock: editing?.stock ?? 0, minStock: editing?.minStock ?? 0,
    description: editing?.description ?? "", active: editing?.active ?? true,
  });
  const [confirmDeact, setConfirmDeact] = useState(false);
  const doSave = () => { if (saveProduct(f, editing?.id)) onClose(); };
  return (
    <>
    <Modal open={open} onClose={onClose} title={editing ? `Edit ${editing.name}` : "Add product"}
      sub={editing ? "Changing the price logs it in price history — old sales keep their price" : undefined}>
      <div className="grid sm:grid-cols-2 gap-3.5">
        <Field label="Product name" className="sm:col-span-2"><input className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Almonds (Badam)" autoFocus /></Field>
        <Field label="Category">
          <select className="inp" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
            {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Unit"><input className="inp" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="kg / L / pc / pack / dozen" /></Field>
        <Field label="Selling price (₹)"><input type="number" className="inp" value={f.price} onChange={(e) => setF({ ...f, price: +e.target.value || 0 })} /></Field>
        <Field label="Cost price (₹)" hint="Used for profit reports & inventory value"><input type="number" className="inp" value={f.costPrice} onChange={(e) => setF({ ...f, costPrice: +e.target.value || 0 })} /></Field>
        <Field label="Current stock"><input type="number" step="0.25" className="inp" value={f.stock} onChange={(e) => setF({ ...f, stock: +e.target.value || 0 })} /></Field>
        <Field label="Minimum stock alert level"><input type="number" step="0.25" className="inp" value={f.minStock} onChange={(e) => setF({ ...f, minStock: +e.target.value || 0 })} /></Field>
        <Field label="Description" className="sm:col-span-2"><input className="inp" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        {editing && (
          <label className="sm:col-span-2 flex items-center gap-2 text-[13px] font-medium cursor-pointer">
            <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="accent-pine-600 w-4 h-4 rounded" />
            Active in store catalogue
          </label>
        )}
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => {
          if (!f.name.trim()) { useApp.getState().toast("Enter a product name", "bad"); return; }
          if (f.price <= 0) { useApp.getState().toast("Selling price must be positive", "bad"); return; }
          if (editing && editing.active && !f.active) { setConfirmDeact(true); return; }
          doSave();
        }}>{editing ? "Save changes" : "Add product"}</Btn>
      </div>
    </Modal>
    <Confirm
      open={confirmDeact}
      onClose={() => setConfirmDeact(false)}
      danger
      yesLabel="Yes, deactivate product"
      title={`Deactivate ${editing?.name}?`}
      sub="Are you sure you are doing this right? Inactive products won't appear in new sales, while past bills remain intact."
      onYes={doSave}
    />
    </>
  );
}

function StockModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const stockAction = useApp((s) => s.stockAction);
  const [type, setType] = useState<"in" | "out" | "adjust">("in");
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  return (
    <Modal open onClose={onClose} title={`Stock — ${product.name}`} sub={`Currently ${qty(product.stock)} ${product.unit} · alert below ${qty(product.minStock)} ${product.unit}`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {([["in", "Stock in", "ok"], ["out", "Stock out", "bad"], ["adjust", "Adjust ±", "warn"]] as const).map(([t, label]) => (
          <button type="button" key={t} onClick={() => setType(t)} className={`px-3 py-2.5 rounded-[10px] text-[13px] font-semibold border transition-all cursor-pointer ${type === t ? "bg-pine-700 text-white border-pine-700" : "border-line dark:border-dline hover:border-pine-400"}`}>{label}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
        <Field label={type === "adjust" ? "Adjustment (+/−)" : `Quantity (${product.unit})`}>
          <input type="number" step="0.25" className="inp" value={amount} onChange={(e) => setAmount(+e.target.value || 0)} autoFocus />
        </Field>
        <Field label="Note"><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Supplier invoice" /></Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn variant="outline" onClick={onClose}>Cancel</Btn>
        <Btn onClick={() => { if (!amount) { useApp.getState().toast("Enter a quantity", "bad"); return; } if (stockAction(product.id, type, amount, note)) onClose(); }}>Update stock</Btn>
      </div>
    </Modal>
  );
}

export default function Products() {
  const db = useDb();
  const { params, canDo, saveCategory, toast } = useApp();
  const [tab, setTab] = useState(params.tab ?? "products");
  const [q, setQ] = useState(params.q ?? "");
  const [cat, setCat] = useState("all");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ open: boolean; editing?: Product }>({ open: false });
  const [stockFor, setStockFor] = useState<Product | null>(null);
  const [newCat, setNewCat] = useState("");
  const per = 9;
  const manage = canDo("products.manage");

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.products
      .filter((p) => (cat === "all" || p.categoryId === cat))
      .filter((p) => !s || p.name.toLowerCase().includes(s))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [db.products, q, cat]);
  const paged = rows.slice((page - 1) * per, page * per);
  const low = lowStock(db);

  return (
    <div>
      <PageHead title="Products & Inventory" sub={`${db.products.length} products · inventory value ${inr(inventoryValue(db))} · ${low.length} low-stock`}>
        <Btn variant="outline" onClick={() => exportXLSX("products", [{ name: "Products", rows: db.products.map((p) => ({ Name: p.name, Category: db.categories.find((c) => c.id === p.categoryId)?.name, Unit: p.unit, "Price (₹)": p.price, "Cost (₹)": p.costPrice, Stock: p.stock, "Min stock": p.minStock, Active: p.active ? "yes" : "no" })) }])}><Download size={14} /> Excel</Btn>
        {manage && <Btn onClick={() => setForm({ open: true })}><Plus size={15} /> Add product</Btn>}
      </PageHead>

      <Tabs active={tab} onChange={setTab} tabs={[
        { id: "products", label: "Products", icon: PackageOpen },
        { id: "inventory", label: "Inventory & Stock", icon: Boxes, badge: low.length },
        { id: "categories", label: "Categories", icon: Tag },
      ]} />

      {tab === "products" && (
        <>
          <div className="flex flex-wrap gap-2 mt-4 items-center">
            <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} className="w-full sm:w-[240px]" />
            <select className="inp !w-auto" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
              <option value="all">All categories</option>
              {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <TableWrap className="mt-3">
            <table className="tbl">
              <thead><tr><th>Product</th><th>Category</th><th className="text-right">Price</th><th className="hidden md:table-cell text-right">Cost</th><th className="text-right">Stock</th><th>Status</th>{manage && <th className="text-right">Actions</th>}</tr></thead>
              <tbody>
                {paged.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span className={`p-2 rounded-lg ${p.active ? "bg-pine-100 text-pine-700 dark:bg-pine-900/50 dark:text-pine-200" : "bg-ink/5 text-mute dark:bg-dink/10 dark:text-dmute"}`}><PackageOpen size={14} /></span>
                        <div><p className="font-semibold text-[13.5px]">{p.name}</p><p className="text-[11px] text-mute dark:text-dmute">{p.description || `per ${p.unit}`}</p></div>
                      </div>
                    </td>
                    <td><Badge tone="neutral">{db.categories.find((c) => c.id === p.categoryId)?.name ?? "—"}</Badge></td>
                    <td className="num text-right font-bold">{inr(p.price)}<span className="text-[10px] text-mute font-normal">/{p.unit}</span></td>
                    <td className="num text-right hidden md:table-cell text-mute">{inr(p.costPrice)}</td>
                    <td className={`num text-right font-semibold ${p.stock <= p.minStock ? "text-bad-600 dark:text-red-300" : ""}`}>{qty(p.stock)} {p.unit}</td>
                    <td>{!p.active ? <Badge tone="neutral">Inactive</Badge> : p.stock <= p.minStock ? <Badge tone="bad">Low stock</Badge> : <Badge tone="ok">In stock</Badge>}</td>
                    {manage && (
                      <td className="text-right">
                        <div className="flex justify-end gap-1">
                          <Btn size="xs" variant="outline" onClick={() => setStockFor(p)}>Stock</Btn>
                          <button type="button" aria-label={`Edit product ${p.name}`} className="p-2 rounded-lg text-pine-600 hover:bg-pine-100 dark:hover:bg-pine-900/40 cursor-pointer" onClick={() => setForm({ open: true, editing: p })}><Pencil size={14} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {paged.length === 0 && <tr><td colSpan={7}><div className="py-10 text-center text-sm text-mute">No products match your search.</div></td></tr>}
              </tbody>
            </table>
          </TableWrap>
          <Pagination page={page} setPage={setPage} total={rows.length} per={per} />
        </>
      )}

      {tab === "inventory" && (
        <div className="grid lg:grid-cols-3 gap-4 mt-4">
          <Card className="lg:col-span-2">
            <CardHead title="Stock movements" sub="Every in/out/adjustment is recorded with a note" />
            <TableWrap className="!border-0 !shadow-none" maxHeight="440px">
              <table className="tbl">
                <thead><tr><th>Date</th><th>Product</th><th>Type</th><th className="text-right">Qty</th><th>Note</th></tr></thead>
                <tbody>
                  {db.stockMoves.slice(0, 60).map((m) => {
                    const p = db.products.find((x) => x.id === m.productId);
                    return (
                      <tr key={m.id}>
                        <td className="num text-xs">{fmtDateFull(m.date)}</td>
                        <td className="font-semibold">{p?.name ?? "deleted product"}</td>
                        <td><Badge tone={m.type === "in" ? "ok" : m.type === "out" ? "info" : "warn"}>{m.type}</Badge></td>
                        <td className={`num text-right font-bold ${m.qty >= 0 ? "text-ok-600" : "text-bad-600 dark:text-red-300"}`}>{m.qty > 0 ? "+" : ""}{qty(m.qty)} {p?.unit}</td>
                        <td className="text-[12px] text-mute dark:text-dmute">{m.note || "—"}</td>
                      </tr>
                    );
                  })}
                  {db.stockMoves.length === 0 && <tr><td colSpan={5}><div className="py-10 text-center text-sm text-mute">No stock movements yet.</div></td></tr>}
                </tbody>
              </table>
            </TableWrap>
          </Card>
          <div className="space-y-4">
            <Card>
              <CardHead title="Low stock" right={low.length > 0 && <Badge tone="bad">{low.length}</Badge>} />
              <div className="px-3 pb-3 space-y-2">
                {low.map((p) => (
                  <div key={p.id} className="flex items-center gap-2.5 rounded-[10px] border border-bad-500/30 bg-bad-100/50 dark:bg-bad-500/10 px-3 py-2.5">
                    <AlertTriangle size={15} className="text-bad-500 shrink-0" />
                    <div className="flex-1 min-w-0"><p className="text-[13px] font-semibold truncate">{p.name}</p><p className="text-[11px] text-mute">min {qty(p.minStock)} {p.unit}</p></div>
                    <span className="num font-bold text-bad-600 dark:text-red-300">{qty(p.stock)} {p.unit}</span>
                    {manage && <Btn size="xs" onClick={() => setStockFor(p)}>Restock</Btn>}
                  </div>
                ))}
                {low.length === 0 && <p className="text-xs text-mute px-2 pb-1">Everything is above minimum stock. ✓</p>}
              </div>
            </Card>
            <Card>
              <CardHead title="Price history" sub="Old sales always keep their historical price" />
              <div className="px-3 pb-3 space-y-1.5 max-h-[280px] overflow-y-auto">
                {db.priceHistory.map((h) => {
                  const p = db.products.find((x) => x.id === h.productId);
                  return (
                    <div key={h.id} className="flex items-center gap-2 text-[12.5px] px-2 py-1.5 rounded-lg hover:bg-pine-50 dark:hover:bg-dcard2">
                      <HistoryIcon size={13} className="text-cream-600 shrink-0" />
                      <span className="font-semibold truncate">{p?.name}</span>
                      <span className="num text-mute">₹{h.oldPrice} → <b className="text-ink dark:text-dink">₹{h.newPrice}</b></span>
                      <span className="ml-auto text-[11px] text-mute num">{fmtDateFull(h.date)}</span>
                    </div>
                  );
                })}
                {db.priceHistory.length === 0 && <p className="text-xs text-mute px-2">No price changes recorded.</p>}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "categories" && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {db.categories.map((c) => {
            const count = db.products.filter((p) => p.categoryId === c.id).length;
            const rev = db.purchases.filter((p) => db.products.find((x) => x.id === p.productId)?.categoryId === c.id).reduce((s, p) => s + p.amount, 0);
            return (
              <Card key={c.id} className="p-4 card-hover">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 rounded-xl bg-cream-100 text-cream-700 dark:bg-cream-500/15 dark:text-cream-400"><Tag size={16} /></span>
                  <div>
                    <p className="font-display font-semibold text-[15px]">{c.name}</p>
                    <p className="text-[11.5px] text-mute dark:text-dmute">{count} products · {inr(rev)} sold all-time</p>
                  </div>
                </div>
              </Card>
            );
          })}
          {manage && (
            <Card className="p-4 flex flex-col justify-center gap-2.5 border-dashed">
              <p className="text-[13px] font-semibold">Add a category</p>
              <div className="flex gap-2">
                <input className="inp" placeholder="e.g. Spices" value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newCat.trim()) { saveCategory(newCat.trim()); setNewCat(""); } }} />
                <Btn size="sm" onClick={() => { if (!newCat.trim()) { toast("Enter a category name", "bad"); return; } saveCategory(newCat.trim()); setNewCat(""); }}>Add</Btn>
              </div>
            </Card>
          )}
        </div>
      )}

      {form.open && <ProductForm open onClose={() => setForm({ open: false })} editing={form.editing} />}
      {stockFor && <StockModal product={stockFor} onClose={() => setStockFor(null)} />}
    </div>
  );
}
