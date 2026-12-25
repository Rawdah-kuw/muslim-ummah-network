"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { shareCanvas } from "@/lib/shareCanvas";
import { loadCanvasFonts } from "@/lib/canvasFonts";

// Draws the quote onto a 1080×1080 dark-green card (the app's logo background)
// and shares it as a PNG via the native share sheet (download fallback on
// desktop). One language per page language.
export default function QuoteDownload({ q, lang, t }) {
  const [busy, setBusy] = useState(false);

  const handle = async () => {
    setBusy(true);
    try {
      const F = await loadCanvasFonts();
      const S = 1080;
      const canvas = document.createElement("canvas");
      canvas.width = S;
      canvas.height = S;
      const ctx = canvas.getContext("2d");
      const ar = lang === "ar";

      ctx.fillStyle = "#16302A";
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = "rgba(127,160,144,0.5)";
      ctx.lineWidth = 3;
      ctx.strokeRect(132, 132, S - 264, S - 264);

      ctx.textAlign = "center";
      ctx.direction = ar ? "rtl" : "ltr";

      ctx.fillStyle = "rgba(127,160,144,0.55)";
      ctx.font = "700 120px Georgia, serif";
      ctx.fillText("❝", S / 2, 252);

      const text = ar ? q.ar : q.en;
      const fam = ar ? F.amiri : F.inter;
      const maxW = S - 324;
      const wrap = (size) => {
        ctx.font = `${ar ? 700 : 500} ${size}px ${fam}`;
        const words = text.split(" ");
        const lines = [];
        let line = "";
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
          else line = test;
        }
        if (line) lines.push(line);
        return lines;
      };
      // The text and its attribution share the space between the quotation mark
      // and the site name, so neither can run into the other.
      const TOP = 250, BOTTOM = 794, ATTR_H = 104;
      const lineK = ar ? 1.75 : 1.45;
      let size = ar ? 84 : 58;
      let lines = wrap(size);
      while (lines.length * size * lineK > BOTTOM - TOP - ATTR_H && size > 26) { size -= 2; lines = wrap(size); }
      const lineH = size * lineK;
      ctx.font = `${ar ? 700 : 500} ${size}px ${fam}`;
      ctx.fillStyle = "#F2ECDD";
      const top = TOP + (BOTTOM - TOP - ATTR_H - lines.length * lineH) / 2;
      let y = top + lineH * 0.66;
      for (const l of lines) { ctx.fillText(l, S / 2, y); y += lineH; }

      const cited = q.source.cited === true;
      const author = ar ? q.source.authorAr : q.source.authorEn;
      const book = q.source[lang] || q.source.ar;
      y = top + lines.length * lineH + 50;
      ctx.direction = ar ? "rtl" : "ltr";
      if (cited) {
        if (author) {
          ctx.fillStyle = "#C8A86B";
          ctx.font = `700 30px ${F.tajawal}`;
          ctx.fillText(author, S / 2, y);
          y += 42;
        }
        ctx.fillStyle = "#7FA090";
        ctx.font = `500 24px ${F.tajawal}`;
        ctx.fillText(ar ? `مقتبَس من كتاب «${book}»` : `Quoted from “${book}”`, S / 2, y);
      } else {
        if (book) {
          ctx.fillStyle = "#A8C3B4";
          ctx.font = `600 30px ${F.tajawal}`;
          ctx.fillText(book, S / 2, y);
          y += 42;
        }
        if (author) {
          ctx.fillStyle = "#C8A86B";
          ctx.font = `700 27px ${F.tajawal}`;
          ctx.fillText(author, S / 2, y);
        }
      }

      ctx.direction = ar ? "rtl" : "ltr";
      ctx.fillStyle = "#F2ECDD";
      ctx.font = `700 38px ${F.tajawal}`;
      ctx.fillText(ar ? "أمة الإسلام" : "Muslim Ummah", S / 2, 866);
      ctx.fillStyle = "rgba(127,160,144,0.9)";
      ctx.font = `400 26px ${F.tajawal}`;
      ctx.fillText("muslimummah.app", S / 2, 914);

      const attribution = cited
        ? `${author ? author + " — " : ""}${ar ? `مقتبَس من كتاب «${book}»` : `Quoted from “${book}”`}`
        : `${author || ""}${book ? (ar ? ` · من كتاب «${book}»` : ` · from “${book}”`) : ""}`;
      const encourage = ar
        ? "📖 لمزيد من القراءة، الكتاب متاح مجانًا على www.muslimummah.app"
        : "📖 For more, read the full book free at www.muslimummah.app";
      const caption = `«${text}»\n${attribution.trim()}\n\n${encourage}`;
      await shareCanvas(canvas, "muslim-ummah-quote.png", caption);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={handle} disabled={busy}
      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium border border-sage-300 text-sage-300 hover:bg-white/10 transition-colors disabled:opacity-60">
      <Share2 size={15} /> {t.shareImage}
    </button>
  );
}
