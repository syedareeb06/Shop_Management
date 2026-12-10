import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, AreaChart, Area, Legend,
} from "recharts";
import { useApp } from "../lib/store";

const useColors = () => {
  const dark = useApp((s) => s.theme === "dark");
  return {
    dark,
    grid: dark ? "#24312a" : "#e4ebe4",
    axis: dark ? "#8ba094" : "#71837a",
    pine: "#1f7350",
    pineSoft: dark ? "#2e7d5b" : "#8bb99d",
    cream: "#e0a93e",
    info: "#2c6d8f",
    bad: "#c04437",
    paper: dark ? "#121a15" : "#ffffff",
  };
};

const fmtK = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v));

function Tip({ active, payload, label, money = true }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card px-3 py-2 text-xs shadow-xl" style={{ borderRadius: 10 }}>
      <p className="font-display font-semibold mb-1">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color || p.fill }} />
          <span className="capitalize text-mute dark:text-dmute">{p.name}:</span>
          <span className="num font-semibold">{money ? "₹" + Number(p.value).toLocaleString("en-IN") : Number(p.value).toLocaleString("en-IN")}</span>
        </p>
      ))}
    </div>
  );
}

export function SalesChart({ data }: { data: { label: string; sales: number; payments: number }[] }) {
  const c = useColors();
  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: c.axis }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 10.5, fill: c.axis }} tickLine={false} axisLine={false} tickFormatter={fmtK} />
          <Tooltip content={<Tip />} cursor={{ fill: c.dark ? "rgba(255,255,255,.04)" : "rgba(31,115,80,.05)" }} />
          <Bar dataKey="sales" name="Sales" fill={c.pine} radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Line dataKey="payments" name="Payments" stroke={c.cream} strokeWidth={2.2} dot={false} type="monotone" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MethodDonut({ data }: { data: { name: string; value: number }[] }) {
  const c = useColors();
  const colors = [c.pine, c.cream, c.info, "#94a3b8"];
  const total = data.reduce((s, d) => s + d.value, 0);
  const nonZero = data.filter((d) => d.value > 0);
  return (
    <div className="flex items-center gap-3">
      <div className="h-[164px] w-[144px] shrink-0 relative">
        {total === 0 ? (
          <div className="h-full w-full flex items-center justify-center">
            <div className="w-[116px] h-[116px] rounded-full border-[14px] border-line dark:border-dline flex items-center justify-center text-[11px] text-mute">
              No data
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={nonZero} dataKey="value" innerRadius={44} outerRadius={66} paddingAngle={3} strokeWidth={0}>
                {nonZero.map((_, i) => <Cell key={i} fill={colors[i % 4]} />)}
              </Pie>
              <Tooltip content={<Tip />} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
      <div className="space-y-2 min-w-0 flex-1">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-[4px] shrink-0" style={{ background: colors[i % 4] }} />
            <span className="text-mute dark:text-dmute w-11">{d.name}</span>
            <span className="num font-semibold ml-auto">₹{d.value.toLocaleString("en-IN")}</span>
            <span className="text-mute dark:text-dmute num w-8 text-right">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LitreArea({ data }: { data: { label: string; litres: number }[] }) {
  const c = useColors();
  return (
    <div className="h-[150px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="milkfill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c.cream} stopOpacity={0.4} />
              <stop offset="100%" stopColor={c.cream} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: c.axis }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 10, fill: c.axis }} tickLine={false} axisLine={false} />
          <Tooltip content={<Tip money={false} />} />
          <Area dataKey="litres" name="Litres" stroke={c.cream} strokeWidth={2} fill="url(#milkfill)" type="monotone" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBars({ data }: { data: { label: string; value: number }[] }) {
  const c = useColors();
  return (
    <div className="h-[220px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} layout="vertical" margin={{ top: 0, right: 10, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 10.5, fill: c.axis }} tickFormatter={fmtK} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="label" tick={{ fontSize: 11, fill: c.axis }} tickLine={false} axisLine={false} width={86} />
          <Tooltip content={<Tip />} cursor={{ fill: c.dark ? "rgba(255,255,255,.04)" : "rgba(31,115,80,.05)" }} />
          <Bar dataKey="value" name="Amount" fill={c.pineSoft} radius={[0, 4, 4, 0]} maxBarSize={16} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PLBars({ data }: { data: { label: string; value: number; fill: string }[] }) {
  const c = useColors();
  return (
    <div className="h-[230px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: c.axis }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 10.5, fill: c.axis }} tickFormatter={fmtK} tickLine={false} axisLine={false} />
          <Tooltip content={<Tip />} cursor={{ fill: c.dark ? "rgba(255,255,255,.04)" : "rgba(31,115,80,.05)" }} />
          <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={46}>
            {data.map((d, i) => <Cell key={i} fill={d.fill} />)}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
