// Keeps the whole mushaf on the device, without the reader having to ask for it.
// One download runs per tab; it survives in-site navigation and continues where
// it stopped the next time the site is open.
import { QURAN_PAGES } from "@/lib/quranIndex";

export const LAST_PAGE_KEY = "quran-page";
const PAUSED_KEY = "quran-offline-paused";
const PAGES_CACHE = "mushaf-hafs-1441"; // also named in public/sw.js
const SITE_CACHE = "mu-cache-v2"; // also named in public/sw.js

export const pageUrl = (n) => `/mushaf/hafs-1441/${String(n).padStart(3, "0")}.webp`;

// Shown on the English page. A new version is a new file (scripts/build_quran_en.py).
export const TRANSLATION_VERSION = "1.1.3";
export const TRANSLATION_URL = `/mushaf/en-hilali-khan-${TRANSLATION_VERSION}.json`;

export const readKey = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
export const writeKey = (k, v) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

// status: off (not supported / not started) | saving | paused | error | done
let state = { status: "off", saved: 0 };
const listeners = new Set();
const set = (next) => {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn(state));
};

export const getOffline = () => state;
export const subscribeOffline = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

// The reader page itself (HTML, scripts, styles, fonts). On a first visit the
// service worker starts too late to have seen these requests.
async function saveReader(lang) {
  const cache = await caches.open(SITE_CACHE);
  const docs = [`/${lang}/quran`, `/${lang}`];
  const assets = new Set(
    performance.getEntriesByType("resource").map((r) => new URL(r.name))
      .filter((u) => u.origin === window.location.origin && u.pathname.startsWith("/_next/static/"))
      .map((u) => u.pathname + u.search)
  );
  for (const doc of docs) {
    const res = await fetch(doc);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.clone().text();
    await cache.put(doc, res);
    for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(m[1].replaceAll("&amp;", "&"));
  }
  await Promise.all([...assets].map(async (u) => (await cache.match(u)) || cache.add(u)));
}

export async function startOffline(lang, { asked = false } = {}) {
  if (state.status === "saving" || state.status === "done") return;
  if (!("caches" in window) || !("serviceWorker" in navigator)) return;
  if (asked) writeKey(PAUSED_KEY, null);
  try {
    const cache = await caches.open(PAGES_CACHE);
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    const queue = [];
    for (let n = 1; n <= QURAN_PAGES; n++) if (!have.has(pageUrl(n))) queue.push(pageUrl(n));
    let saved = QURAN_PAGES - queue.length;

    // Do not spend 150 MB of mobile data unasked, where the browser tells us.
    const net = navigator.connection;
    const costly = net?.saveData || net?.type === "cellular";
    if (queue.length && !asked && (readKey(PAUSED_KEY) || costly)) return set({ status: "paused", saved });
    if (state.status === "saving") return;

    set({ status: queue.length ? "saving" : "done", saved });
    await saveReader(lang);
    if (lang === "en" && !have.has(TRANSLATION_URL)) await cache.add(TRANSLATION_URL);
    if (!queue.length) return;
    navigator.storage?.persist?.().catch(() => {});
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (queue.length && state.status === "saving") {
          const url = queue.shift();
          if (!(await cache.match(url))) await cache.add(url);
          saved += 1;
          set({ saved });
        }
      })
    );
    if (state.status === "saving") set({ status: "done" });
  } catch {
    if (state.status === "saving") set({ status: "error" });
  }
}

export function pauseOffline() {
  writeKey(PAUSED_KEY, "1");
  set({ status: "paused" });
}
