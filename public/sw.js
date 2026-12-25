// Minimal service worker — enables PWA installability + light offline fallback.
const CACHE = "mu-cache-v2";
// Mushaf pages: kept across releases, also filled by components/Quran.jsx.
const MUSHAF_CACHE = "mushaf-hafs-1441";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE && k !== MUSHAF_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first for SAME-ORIGIN GET only. Never touch cross-origin requests
// (Supabase, external APIs) — let the browser handle them directly.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch { return; }
  if (url.origin !== self.location.origin) return;
  // Mushaf pages never change: serve the saved copy first.
  if (url.pathname.startsWith("/mushaf/")) {
    e.respondWith(
      caches.open(MUSHAF_CACHE).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.status === 200) c.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (req.mode === "navigate" || res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        // Offline, /ar/quran?page=5 is the same document as /ar/quran.
        const exact = await caches.match(req);
        if (exact) return exact;
        const page = req.mode === "navigate" && (await caches.match(req, { ignoreSearch: true }));
        return page || Response.error();
      })
  );
});
