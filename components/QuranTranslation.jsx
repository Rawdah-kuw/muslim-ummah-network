"use client";

import { useEffect, useState } from "react";
import { SURAHS } from "@/lib/quranIndex";
import { TRANSLATION_URL, TRANSLATION_VERSION } from "@/lib/mushafOffline";

let request; // one download per visit, shared by all pages
const load = () => {
  request ??= fetch(TRANSLATION_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .catch((e) => {
      request = undefined;
      throw e;
    });
  return request;
};

// The English meanings of the ayahs on one mushaf page. The publisher's terms
// forbid changing the text: show it whole, footnotes included.
export default function QuranTranslation({ t, page }) {
  const [pages, setPages] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    load().then((p) => live && setPages(p), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <div lang="en" dir="ltr" className="px-2">
      <h2 className="text-lg font-bold text-pine-800">{t.quranTranslation}</h2>
      <p className="text-xs text-slate-500 mb-4">{t.quranTranslators}</p>

      {failed && (
        <p role="alert" className="text-sm text-slate-500">
          {t.quranTranslationError}{" "}
          <button type="button" className="underline text-sage-600" onClick={() => setAttempt((a) => a + 1)}>
            {t.quranRetry}
          </button>
        </p>
      )}
      {!pages && !failed && <p className="text-sm text-slate-500">{t.quranTranslationLoading}</p>}

      {pages?.[page - 1].map(([s, a, text, notes]) => (
        <div key={`${s}:${a}`} data-ayah={`${s}:${a}`}>
          {a === 1 && (
            <h3 className="text-center font-bold text-pine-800 border-y border-pearl-200 py-2 my-4">
              {s}. {SURAHS[s - 1].en}
            </h3>
          )}
          <div className="flex gap-3 py-3 border-b border-pearl-200">
            <span className="shrink-0 w-12 text-xs font-bold text-sage-600 tabular-nums pt-1">{s}:{a}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-relaxed text-ink whitespace-pre-line break-words">{text}</p>
              {notes && (
                <details className="mt-2 text-[13px] leading-relaxed text-ink opacity-90">
                  <summary className="cursor-pointer py-1 font-medium text-sage-600">{t.quranFootnotes}</summary>
                  <p className="whitespace-pre-line break-words mt-1">{notes}</p>
                </details>
              )}
            </div>
          </div>
        </div>
      ))}

      <p className="text-xs text-slate-400 leading-relaxed mt-4">
        {t.quranTranslationSource}{" "}
        <a href="https://quranenc.com/en/browse/english_hilali_khan" target="_blank" rel="noopener noreferrer"
          className="underline text-sage-600">QuranEnc.com</a>, {t.quranVersion} {TRANSLATION_VERSION}
      </p>
    </div>
  );
}
