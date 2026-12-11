import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initCloud } from "./lib/cloud";

initCloud();

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);

// PWA: enable Add-to-Home-Screen installability & auto-refresh stale offline caches after deploys
if ("serviceWorker" in navigator && (import.meta as any).env?.PROD) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        void reg.update();
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") void reg.update();
        });
      })
      .catch(() => {});
  });
}
