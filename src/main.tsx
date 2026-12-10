import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initCloud } from "./lib/cloud";

initCloud();

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);

// PWA: enable Add-to-Home-Screen installability
if ("serviceWorker" in navigator && (import.meta as any).env?.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
