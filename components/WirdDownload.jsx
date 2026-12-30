"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { shareCanvas } from "@/lib/shareCanvas";

// Draws the day's reminder onto a 1080×1080 canvas (Instagram square) with the
// site identity, then shares it as a PNG through the native share sheet
// (falls back to a download on desktop). No server, no library.
export default function WirdDownload({ item, lang, t }) {
  const [busy, setBusy] = useState(false);

  const handle = async (e) => {
    // The mushaf font is set on the wird section, not on the body.
    const HAFS = getComputedStyle(e.currentTarget).getPropertyValue("--font-hafs").trim();
    setBusy(true);
    try {
      // next/font renames the families, so read the real names from the CSS variables.
      const css = getComputedStyle(document.body);
      const fam = (v, fallback) => {
        const name = css.getPropertyValue(v).trim();
        return name ? `${name}, ${fallback}` : fallback;
      };
      const AMIRI = fam("--font-amiri", "serif");
      const TAJAWAL = fam("--font-tajawal", "sans-serif");
      const INTER = fam("--font-inter", "sans-serif");
      if (document.fonts) {
        await Promise.all([
          document.fonts.load(`700 40px ${AMIRI}`, item.ar),
          document.fonts.load(`500 34px ${TAJAWAL}`, "ورد"),
          document.fonts.load(`700 40px ${TAJAWAL}`, "ورد"),
          document.fonts.load(`500 38px ${INTER}`, item.en),
        ]).catch(() => {});
        await document.fonts.ready;
      }
      // Verses use the mushaf text, but only once its font is really there.
      const mushaf = lang === "ar" && item.q && HAFS && document.fonts &&
        (await document.fonts.load(`400 40px ${HAFS}`, item.q).then((f) => f.length > 0, () => false));
      const S = 1080;
      const canvas = document.createElement("canvas");
      canvas.width = S;
      canvas.height = S;
      const ctx = canvas.getContext("2d");
      const rtl = lang === "ar";

      ctx.fillStyle = "#FDFBF7";
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = "#D7E4DD";
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, S - 96, S - 96);

      ctx.textAlign = "center";
      ctx.direction = rtl ? "rtl" : "ltr";

      ctx.fillStyle = "#4F7263";
      ctx.font = `500 34px ${TAJAWAL}`;
      ctx.fillText(`${t.wirdLabel} · ${t.wirdTypes[item.type]}`, S / 2, 195);

      // One language per image, like the app: the Arabic original on the Arabic
      // site, the meaning on the English site.
      const maxW = S - 220;
      const body = mushaf ? item.q : rtl ? item.ar : item.en;
      const family = mushaf ? `${HAFS}, ${AMIRI}` : rtl ? AMIRI : INTER;
      const weight = mushaf ? 400 : rtl ? 700 : 500;
      const lineH = rtl ? 2 : 1.5;
      const wrap = (str, size, fam) => {
        ctx.font = `${weight} ${size}px ${fam}`;
        const words = str.split(" ");
        const lines = [];
        let line = "";
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > maxW && line) {
            lines.push(line);
            line = w;
          } else line = test;
        }
        if (line) lines.push(line);
        return lines;
      };

      // As large as fits between the label above and the site name below.
      const TOP = 258, BOTTOM = 850, SOURCE_H = 80;
      let size = rtl ? 96 : 64;
      let lines = wrap(body, size, family);
      while (lines.length * size * lineH + SOURCE_H > BOTTOM - TOP && size > 28) {
        size -= 2;
        lines = wrap(body, size, family);
      }
      const lh = size * lineH;
      let y = TOP + (BOTTOM - TOP - lines.length * lh - SOURCE_H) / 2 + lh * 0.68;

      ctx.font = `${weight} ${size}px ${family}`;
      ctx.fillStyle = "#1B3B2B";
      for (const l of lines) { ctx.fillText(l, S / 2, y); y += lh; }

      ctx.fillStyle = "#4F7263";
      ctx.font = `500 32px ${TAJAWAL}`;
      ctx.fillText(item.source[lang] || item.source.ar || "", S / 2, y - lh * 0.68 + 62);

      ctx.fillStyle = "#1B3B2B";
      ctx.font = `700 40px ${TAJAWAL}`;
      ctx.fillText(t.siteName, S / 2, 912);
      ctx.fillStyle = "#94A3B8";
      ctx.font = `400 27px ${TAJAWAL}`;
      ctx.fillText(
        rtl ? "صدقة جارية عن علي عبد العزيز الصدّيقي رحمه الله" : "A sadaqah jariyah for Ali Abdulaziz Alseddiqi",
        S / 2,
        960
      );
      ctx.fillText("muslimummah.app", S / 2, 1002);

      const caption = `${rtl ? item.ar : item.en}\n${item.source[lang] || item.source.ar || ""}\n\n${t.shareText}\nwww.muslimummah.app`;
      await shareCanvas(canvas, "muslim-ummah-wird.png", caption);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={handle} disabled={busy}
      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium border border-sage-300 text-sage-600 bg-white hover:bg-sage-100 transition-colors disabled:opacity-60">
      <Share2 size={15} /> {t.shareImage}
    </button>
  );
}
