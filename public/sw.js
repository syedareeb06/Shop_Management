/* ShopKhata service worker — network-first for HTML/assets so deployed updates load immediately. */
const CACHE = "shopkhata-v2";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // never cache Supabase / external APIs

  const isNav = e.request.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith(".html");

  if (isNav) {
    // Always hit network with no-store for the entry HTML so new Vite bundle hashes are picked up right away
    e.respondWith(
      fetch(new Request(e.request, { cache: "no-store" }))
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("/index.html", copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match("/index.html").then((m) => m || new Response("Offline", { status: 503 })))
    );
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
