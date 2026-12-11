import FluxLines from "./reactbits/FluxLines";
import GhostFibers from "./reactbits/GhostFibers";
import MoltenMetal from "./reactbits/MoltenMetal";
import Antigravity from "./reactbits/Antigravity";
import MagicRings from "./reactbits/MagicRings";

export type BackgroundVariant = "flux" | "ghost" | "molten" | "antigravity" | "rings";

const ROUTE_BG: Record<string, BackgroundVariant> = {
  dashboard: "flux",
  reports: "flux",
  audit: "flux",
  customers: "ghost",
  customer: "ghost",
  staff: "ghost",
  milk: "rings",
  billing: "rings",
  products: "antigravity",
  suppliers: "antigravity",
  sales: "molten",
  expenses: "molten",
  cashbook: "molten",
  whatsapp: "molten",
  excel: "molten",
  settings: "molten",
  about: "rings",
  terms: "flux",
};

export function backgroundForRoute(route: string): BackgroundVariant {
  return ROUTE_BG[route] ?? "flux";
}

export default function PageBackground({
  route,
  variant,
  theme,
}: {
  route?: string;
  variant?: BackgroundVariant;
  theme: "dark" | "light";
}) {
  const kind = variant ?? backgroundForRoute(route ?? "dashboard");
  const light = theme === "light";

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
      {kind === "flux" && (
        <FluxLines
          colors={["#ffffff", "#ffffff", "#ffffff"]}
          lightMode={light}
          speed={0.42}
          scale={1.8}
          opacity={light ? 0.14 : 0.24}
        />
      )}
      {kind === "ghost" && (
        <GhostFibers
          lightMode={light}
          glowColor={light ? "#1f7350" : "#34d399"}
          lineColor={light ? "#131389" : "#e2e8f0"}
          secondaryColor={light ? "#0b4a31" : "#818cf8"}
          speed={0.45}
          threads={56}
          brightness={light ? 0.75 : 0.9}
          style={{ opacity: light ? 0.22 : 0.3 }}
        />
      )}
      {kind === "rings" && (
        <MagicRings
          theme={theme}
          color={light ? "#1f7350" : "#34d399"}
          colorTwo={light ? "#131389" : "#e0a93e"}
          ringCount={6}
          speed={0.75}
          glow={0.9}
          opacity={light ? 0.22 : 0.34}
        />
      )}
      {kind === "antigravity" && (
        <Antigravity
          lightMode={light}
          colors={light ? ["#0b4a31", "#131389", "#b45309"] : ["#34d399", "#e0a93e", "#60a5fa"]}
          count={900}
          particleSize={0.85}
          waveSpeed={0.35}
          opacity={light ? 0.26 : 0.38}
        />
      )}
      {kind === "molten" && (
        <MoltenMetal
          lightMode={light}
          colors={light ? ["#0b4a31", "#131389"] : ["#1f7350", "#4f46e5"]}
          coreColor={light ? "#18181b" : "#ffffff"}
          speed={0.28}
          scale={3.6}
          glow={1.25}
          opacity={light ? 0.16 : 0.26}
        />
      )}
    </div>
  );
}
