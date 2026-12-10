import { Milk } from "lucide-react";

/** Branded splash / transition loader for Bilal Dairy & General Store (ShopKhata). */
export default function LoadingScreen({ label = "Loading ledger…" }: { label?: string }) {
  return (
    <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-pine-950 text-white anim-fade select-none">
      {/* Subtle radial glow */}
      <div className="absolute w-72 h-72 rounded-full bg-pine-500/20 blur-3xl pointer-events-none" />
      <div className="absolute w-48 h-48 rounded-full bg-cream-500/12 blur-2xl pointer-events-none" />

      <div className="relative flex flex-col items-center">
        {/* Orbiting ring + emblem */}
        <div className="relative w-20 h-20 flex items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-white/10" />
          <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-cream-400 border-r-emerald-400 animate-spin" style={{ animationDuration: "1.05s" }} />
          <span className="w-12 h-12 rounded-2xl bg-cream-500 text-pine-950 flex items-center justify-center shadow-lg shadow-pine-950/60 animate-pulse">
            <Milk size={24} />
          </span>
        </div>

        <p className="font-display font-bold text-lg tracking-tight mt-5">Bilal Dairy &amp; General Store</p>
        <p className="text-[11.5px] text-pine-300 mt-1 tracking-wide">{label}</p>

        {/* Smooth indeterminate bar */}
        <div className="w-44 h-1 rounded-full bg-white/10 overflow-hidden mt-4">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-pine-400 via-cream-400 to-pine-400 loader-bar" />
        </div>
      </div>
    </div>
  );
}
