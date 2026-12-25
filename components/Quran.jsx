"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { JUZ_PAGES, QURAN_PAGES, SURAHS } from "@/lib/quranIndex";

const LAST_PAGE_KEY = "quran-page";
const CACHE = "mushaf-hafs-1441"; // also named in public/sw.js
const pageUrl = (n) => `/mushaf/hafs-1441/${String(n).padStart(3, "0")}.webp`;
const ALL_PAGES = Array.from({ length: QURAN_PAGES }, (_, i) => i + 1);

const validPage = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= QURAN_PAGES ? n : null;
};

// Resume from ?page=, then from the last page read on this device.
function initialPage() {
  const fromUrl = validPage(new URLSearchParams(window.location.search).get("page"));
  if (fromUrl) return fromUrl;
  try {
    return validPage(localStorage.getItem(LAST_PAGE_KEY)) || 1;
  } catch {
    return 1;
  }
}

// Last entry that starts on or before the page.
const surahAt = (page) => SURAHS.filter((s) => s.page <= page).at(-1).n;
const juzAt = (page) => JUZ_PAGES.filter((p) => p <= page).length;

// Saves all pages on the device so the mushaf opens without internet.
function OfflineButton({ t }) {
  const [saved, setSaved] = useState(null); // null until the cache was read
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    if ("caches" in window && "serviceWorker" in navigator) {
      caches.open(CACHE).then((c) => c.keys()).then((k) => alive.current && setSaved(k.length)).catch(() => {});
    }
    return () => {
      alive.current = false;
    };
  }, []);

  const save = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await navigator.storage?.persist?.();
      const cache = await caches.open(CACHE);
      const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
      const queue = ALL_PAGES.map(pageUrl).filter((u) => !have.has(u));
      let done = QURAN_PAGES - queue.length;
      setSaved(done);
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (queue.length && alive.current) {
            await cache.add(queue.shift());
            done += 1;
            if (alive.current) setSaved(done);
          }
        })
      );
    } catch {
      if (alive.current) setFailed(true);
    }
    if (alive.current) setBusy(false);
  };

  if (saved === null) return null;
  if (saved >= QURAN_PAGES) {
    return (
      <p className="flex items-center justify-center gap-1.5 text-sm text-sage-600 mt-4">
        <Check size={16} /> {t.quranOfflineReady}
      </p>
    );
  }
  return (
    <div className="text-center mt-4">
      <button type="button" onClick={save} disabled={busy}
        className="inline-flex items-center gap-2 px-4 h-11 rounded-xl border border-sage-300 text-sm font-medium text-sage-600 hover:bg-sage-100 transition-colors disabled:opacity-70">
        <Download size={16} />
        {busy ? <>{t.quranOfflineBusy} <span dir="ltr">{saved} / {QURAN_PAGES}</span></> : t.quranOffline}
      </button>
      {failed && <p role="alert" className="text-xs text-slate-500 mt-2">{t.quranOfflineError}</p>}
    </div>
  );
}

export default function Quran({ t, lang }) {
  const [page, setPage] = useState(null);
  const [surah, setSurah] = useState(1);
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [attempt, setAttempt] = useState(0);
  const touch = useRef(null);
  const ar = lang === "ar";

  const goTo = useCallback((n, surahNo) => {
    if (!validPage(n)) return;
    setPage(n);
    setTyped(String(n));
    setSurah(surahNo ?? surahAt(n)); // several short surahs can share a page
    setStatus("loading");
    setAttempt((a) => a + 1);
    try {
      localStorage.setItem(LAST_PAGE_KEY, String(n));
    } catch {
      /* ignore */
    }
    window.history.replaceState(window.history.state, "", `?page=${n}`);
  }, []);

  useEffect(() => {
    goTo(initialPage());
  }, [goTo]);

  // Arrow keys turn pages as in a printed mushaf: left = forward.
  useEffect(() => {
    const onKey = (e) => {
      if (!page || e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
      if (e.key === "ArrowLeft") goTo(page + 1);
      else if (e.key === "ArrowRight") goTo(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, goTo]);

  const onLoad = () => {
    setStatus("ready");
    for (const n of [page + 1, page - 1]) if (validPage(n)) new Image().src = pageUrl(n);
  };

  const onTouchStart = (e) => {
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.05;
    touch.current = e.touches.length === 1 && !zoomed
      ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    // The next page lies to the left, so it is pulled in by swiping right.
    if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) goTo(dx > 0 ? page + 1 : page - 1);
  };

  const submitPage = (e) => {
    e.preventDefault();
    const n = validPage(typed);
    if (n) goTo(n);
    else setTyped(String(page ?? 1));
  };

  const field = "h-10 rounded-xl border border-sage-300 bg-white text-pine-800 text-sm font-medium px-2 min-w-0";
  const arrow = "flex items-center justify-center gap-1 h-11 px-4 rounded-xl bg-sage-600 text-cream text-sm font-semibold hover:bg-pinebtn transition-colors disabled:opacity-40";

  return (
    <section className="max-w-3xl mx-auto px-2 md:px-6 py-4">
      <h1 className="text-xl font-bold text-pine-800 text-center">{t.quranTitle}</h1>
      <p className="text-xs text-sage-600 mb-3 text-center">{t.quranEdition}</p>

      <div className="grid grid-cols-[1.5fr_1fr_1fr] gap-2 mb-3 px-1">
        <select aria-label={t.quranSurah} className={field} value={surah} disabled={!page}
          onChange={(e) => goTo(SURAHS[Number(e.target.value) - 1].page, Number(e.target.value))}>
          {SURAHS.map((s) => (
            <option key={s.n} value={s.n}>{s.n}. {ar ? s.ar : s.en}</option>
          ))}
        </select>
        <select aria-label={t.quranJuz} className={field} value={juzAt(page ?? 1)} disabled={!page}
          onChange={(e) => goTo(JUZ_PAGES[Number(e.target.value) - 1])}>
          {JUZ_PAGES.map((_, i) => (
            <option key={i} value={i + 1}>{t.quranJuz} {i + 1}</option>
          ))}
        </select>
        <form onSubmit={submitPage} className="flex items-center gap-1.5 min-w-0">
          <label htmlFor="quran-page" className="text-xs text-slate-500">{t.quranPage}</label>
          <input id="quran-page" className={`${field} w-full text-center`} inputMode="numeric" enterKeyHint="go"
            value={typed} disabled={!page} onChange={(e) => setTyped(e.target.value)}
            onFocus={(e) => e.target.select()} />
        </form>
      </div>

      <div className="relative rounded-xl border border-pearl-200 overflow-hidden aspect-[1435/2056]"
        style={{ touchAction: "pan-y pinch-zoom" }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {status !== "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-sm text-center text-slate-500">
            {status === "loading" ? <p>{t.quranLoading}</p> : (
              <>
                <p role="alert">{t.quranError}</p>
                <button type="button" className={arrow} onClick={() => goTo(page, surah)}>{t.quranRetry}</button>
              </>
            )}
          </div>
        )}
        {page && status !== "error" && (
          // eslint-disable-next-line @next/next/no-img-element -- must be served untouched, never recompressed
          <img key={`${page}-${attempt}`} src={pageUrl(page)} width={1435} height={2056} draggable={false}
            alt={`${t.quranTitle}: ${t.quranPage} ${page}`} data-page={page}
            onLoad={onLoad} onError={() => setStatus("error")}
            className="quran-page relative block w-full h-auto" />
        )}
      </div>

      {/* The mushaf turns right-to-left in both site languages. */}
      <div dir="rtl" className="flex items-center justify-between gap-3 mt-3 px-1">
        <button type="button" className={arrow} disabled={!page || page === 1} onClick={() => goTo(page - 1)}>
          <ChevronRight size={18} /> {t.quranPrev}
        </button>
        <span dir="ltr" className="text-sm font-semibold text-slate-500 tabular-nums">
          {page ?? "–"} / {QURAN_PAGES}
        </span>
        <button type="button" className={arrow} disabled={!page || page === QURAN_PAGES} onClick={() => goTo(page + 1)}>
          {t.quranNext} <ChevronLeft size={18} />
        </button>
      </div>

      <OfflineButton t={t} />

      <p className="text-xs text-slate-400 text-center leading-relaxed mt-4 px-3">
        {t.quranSource}{" "}
        <a href="https://qurancomplex.gov.sa/mushaf-printing" target="_blank" rel="noopener noreferrer"
          className="underline text-sage-600">{t.quranSourceLink}</a>
      </p>
    </section>
  );
}
