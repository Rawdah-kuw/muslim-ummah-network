"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { shareCanvas } from "@/lib/shareCanvas";

// Draws the day's reminder onto a 1080×1080 canvas (Instagram square) with the
// site identity, then shares it as a PNG through the native share sheet
// (falls back to a download on desktop). No server, no library.
export default function WirdDownload({ item, lang, t }) {
  const [busy, setBusy] = useState(false);

  const handle = async () => {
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

      // On the website the wird card shows BOTH the Arabic original and the
      // English meaning together (the app shows one language; the website both).
      const maxW = S - 240;
      const wrap = (str, size, fam) => {
        ctx.font = `700 ${size}px ${fam}`;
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

      let arSize = 62;
      let arLines = wrap(item.ar, arSize, AMIRI);
      while (arLines.length * arSize * 1.6 > 380 && arSize > 28) {
        arSize -= 4;
        arLines = wrap(item.ar, arSize, AMIRI);
      }
      let enSize = 38;
      let enLines = wrap(item.en, enSize, INTER);
      while (enLines.length * enSize * 1.5 > 240 && enSize > 22) {
        enSize -= 3;
        enLines = wrap(item.en, enSize, INTER);
      }
      // Keep the whole block between the label above and the site name below.
      const TOP = 225, BOTTOM = 840;
      const blockH = () => arLines.length * arSize * 1.6 + 60 + enLines.length * enSize * 1.5 + 65;
      while (blockH() > BOTTOM - TOP && (arSize > 30 || enSize > 20)) {
        if (arSize > 30) { arSize -= 2; arLines = wrap(item.ar, arSize, AMIRI); }
        if (blockH() > BOTTOM - TOP && enSize > 20) { enSize -= 1; enLines = wrap(item.en, enSize, INTER); }
      }
      const arLH = arSize * 1.6, enLH = enSize * 1.5;
      let y = TOP + (BOTTOM - TOP - blockH()) / 2 + arSize * 1.2;

      ctx.direction = "rtl";
      ctx.font = `700 ${arSize}px ${AMIRI}`;
      ctx.fillStyle = "#1B3B2B";
      for (const l of arLines) { ctx.fillText(l, S / 2, y); y += arLH; }

      y += 6;
      ctx.strokeStyle = "#D7E4DD";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(S / 2 - 80, y);
      ctx.lineTo(S / 2 + 80, y);
      ctx.stroke();
      y += 46;

      ctx.direction = "ltr";
      ctx.font = `500 ${enSize}px ${INTER}`;
      ctx.fillStyle = "#44603F";
      for (const l of enLines) { ctx.fillText(l, S / 2, y); y += enLH; }

      ctx.direction = "rtl";
      ctx.fillStyle = "#4F7263";
      ctx.font = `500 32px ${TAJAWAL}`;
      ctx.fillText(item.source.ar || item.source[lang] || "", S / 2, y + 10);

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

      const caption = `${item.ar}\n${item.en}\n${item.source[lang] || item.source.ar || ""}\n\n${t.shareText}\nwww.muslimummah.app`;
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
