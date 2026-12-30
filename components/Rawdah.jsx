"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Sprout, MapPin, Video, MessageCircle, Instagram, Clock, Building2, Share2, Send } from "lucide-react";
import SectionHead from "./SectionHead";
import { waNumber, canAskForLink, dayLabel, typeLabel, timeLabel } from "@/lib/lessonFormat";
import { loadCanvasFonts } from "@/lib/canvasFonts";

// Public (publishable) Supabase credentials — safe to expose; RLS allows reading published lessons only.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://buvsgjiqtaftyexjvyzw.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_kRtGr0a2Tun1CQweltlxjw_qfQRQGTr";
const db = createClient(SUPABASE_URL, SUPABASE_KEY);

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
// Gender: explicit field wins; otherwise infer from the teacher's honorific.
// (Existing Rawdah data is women's lessons, so default to "نساء".)
// Infer gender from honorifics / kunya / name patterns — used ONLY when the stored
// `gender` field is empty. Handles abbreviations (د. / أ.) and «عبد الـ…» names.
function inferGender(teacher, title) {
  const s = `${teacher || ""} ${title || ""}`
    .replace(/[إأآا]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
  // — female signals (checked first) —
  if (/(الشيخه|الدكتوره|الاستاذه|الواعظه|الباحثه|المعلمه|الداعيه|الاخت|المربيه|المدربه)/.test(s)) return "نساء";
  if (/(^|\s)ام\s/.test(s)) return "نساء";
  if (/للنساء|النساء فقط|نسائي/.test(s)) return "نساء";
  if (/(مريم|فاطمه|نوره|حصه|ساره|ابتسام|جميله|منيره|هيا|دلال|شيخه|موضي|بشاير|غريبه|امل|هدي|عائشه|خديجه|زينب|رقيه|اسماء|لطيفه|منال|صفاء|انفال|شيماء|وضحه|حنان|شهد|نجلاء|عبير)/.test(s)) return "نساء";
  // — male signals —
  if (/(الشيخ|الدكتور|الاستاذ|الداعي)(?!ه)/.test(s)) return "رجال";
  if (/(^|\s)(ابو|بن|ابن)\s/.test(s)) return "رجال";
  if (/(^|\s)عبد\s?ال/.test(s)) return "رجال";
  if (/(محمد|احمد|علي|عمر|خالد|يوسف|ابراهيم|صالح|سعد|فهد|ناصر|سلطان|بدر|طارق|زياد|حسن|حسين|عثمان|مشاري|عادل|وليد|ماجد|فيصل|عبدالله|سلمان)/.test(s)) return "رجال";
  return null; // unknown
}
function genderOf(l) {
  if (l.gender === "رجال") return "رجال";
  if (l.gender === "نساء") return "نساء";
  return inferGender(l.teacher, l.title) || "نساء"; // conservative default
}
const todayName = () => DAYS[new Date().getDay()];

// Main WhatsApp group — where zoom links / lesson details are posted, used as the
// fallback for any lesson that has no dedicated group/link.
const GROUP_LINK = "https://chat.whatsapp.com/J394CWBV7zw3aIexoulZAQ";

function fmtDate(d) {
  if (!d) return "";
  const p = String(d).split("-");
  return p.length === 3 ? `${+p[2]}/${+p[1]}/${p[0]}` : String(d);
}

// Convert a time string to minutes-from-midnight for correct chronological sorting.
// Handles digits, ص/م, and prayer-based times such as «بعد صلاة الفجر» / «بعد المغرب».
const PRAYER_TIMES = [
  [/(?:بعد|عقب)\s*العشاء/, 1200],
  [/قبل\s*العشاء/, 1170],
  [/(?:بعد|عقب)\s*المغرب/, 1110],
  [/قبل\s*المغرب/, 1050],
  [/(?:بعد|عقب)\s*العصر/, 960],
  [/قبل\s*العصر/, 870],
  [/(?:بعد|عقب)\s*الظهر/, 750],
  [/قبل\s*الظهر/, 690],
  // Friday prayer (الجمعة) ~11:45 (varies by month, mostly 11:30–12:00);
  // «بعد الجمعة» ~12:15. Must precede the bare «الجمعه» rule below.
  [/(?:بعد|عقب)\s*الجمعه/, 735],
  [/قبل\s*الجمعه/, 675],
  [/(?:بعد|عقب)\s*الضحي/, 540],
  [/(?:بعد|عقب)\s*(?:الاشراق|الشروق)/, 420],
  [/(?:بعد|عقب)\s*الفجر/, 330],
  // Bare prayer name (no بعد/قبل) — treat as at that prayer.
  [/العشاء/, 1195], [/المغرب/, 1105], [/العصر/, 955],
  [/الظهر/, 745], [/الجمعه/, 705], [/الشروق|الاشراق/, 415], [/الفجر/, 325],
];
function parseTime(t) {
  if (!t) return 9999;
  const s = String(t)
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString())
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/صلاه/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const [re, v] of PRAYER_TIMES) if (re.test(s)) return v;
  const m = s.match(/(\d{1,2}):(\d{2})/);
  if (!m) return 9999;
  let h = +m[1];
  const min = +m[2];
  const pm = /م|pm|مساء/i.test(s), am = /ص|am|صباح/i.test(s);
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  if (!pm && !am && h >= 1 && h <= 7) h += 12;
  return h * 60 + min;
}

const RAWDAH_URL = "https://muslimummah.app/ar/rawdah";
// Ends every shared Rawdah text; the link opens the Rawdah page itself.
const RAWDAH_INVITE = `📍 لموقع الدرس أو رابط الزوم أو رقم الواتساب، ادخلوا الموقع:\n${RAWDAH_URL}`;

// Normalize Arabic text so near-duplicates collapse (spaces, honorifics, digits, punctuation).
const HONORIFICS = ["د", "ا", "الدكتور", "الدكتوره", "دكتور", "دكتوره", "الشيخ", "الشيخه",
  "شيخ", "شيخه", "الاستاذ", "الاستاذه", "استاذ", "استاذه", "الاخت", "الواعظه", "الداعيه",
  "المعلمه", "الباحثه"];
function normalizeText(s) {
  if (!s) return "";
  const t = String(s)
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString())
    .replace(/[ً-ْ]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[.،,؛:!؟"'()\-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return t.split(" ").filter((w) => w && !HONORIFICS.includes(w)).join(" ");
}

// Native share sheet (iPhone/Android) with WhatsApp fallback.
async function shareText(text) {
  if (typeof navigator !== "undefined" && navigator.share) {
    try { await navigator.share({ text }); return; } catch { return; }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}
function lessonText(l) {
  const women = genderOf(l) === "نساء";
  const dt = l.day + (l.lesson_date ? ` ${fmtDate(l.lesson_date)}` : (l.is_recurring ? " (أسبوعي)" : ""));
  const loc = [l.area, l.location].filter(Boolean).join(" - ");
  return [
    `🌿 ${l.title || ""}`,
    l.teacher ? `👤 ${l.teacher}` : "",
    `📅 ${dt}`,
    l.time ? `🕐 ${l.time} (بتوقيت الكويت)` : "",
    loc ? `📍 ${loc}` : "",
    women ? "🌸 درس للنساء" : "👥 للجميع",
    "",
    "روضة — شبكة أمة الإسلام",
  ].filter(Boolean).join("\n") + `\n\n${RAWDAH_INVITE}`;
}
function scheduleText(day, list) {
  const lines = [`🌿 دروس ${day} — روضة`, ""];
  for (const l of list) {
    const bits = [l.title, l.teacher, l.time].filter(Boolean);
    lines.push(`• ${bits.join(" — ")}`);
  }
  lines.push("", "الأوقات بتوقيت الكويت (GMT+3)", "", RAWDAH_INVITE);
  return lines.join("\n");
}

function roundRectPath(x, X, Y, W, H, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + W, Y, X + W, Y + H, r);
  x.arcTo(X + W, Y + H, X, Y + H, r);
  x.arcTo(X, Y + H, X, Y, r);
  x.arcTo(X, Y, X + W, Y, r);
  x.closePath();
}
// Draw centered, word-wrapped text; returns the y after the last line.
function drawWrapped(x, text, cx, y, maxW, lineH) {
  const words = String(text).split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  for (const ln of lines) { x.fillText(ln, cx, y); y += lineH; }
  return y;
}
// Render a lesson as a 1080×1080 shareable card (like the daily-wird image), then share/download it.
// Real font names for the share images; filled in before each drawing.
let F = { amiri: "serif", tajawal: "sans-serif" };

async function shareLessonImage(l) {
  F = await loadCanvasFonts();
  const S = 1080;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const x = c.getContext("2d");
  const women = genderOf(l) === "نساء";
  const accent = women ? "#b58d88" : "#5a7a8a";
  x.fillStyle = women ? "#fbf1f3" : "#eef4fa";
  x.fillRect(0, 0, S, S);
  x.fillStyle = "#FDFBF7"; roundRectPath(x, 56, 56, S - 112, S - 112, 46); x.fill();
  x.strokeStyle = "#e7ddd8"; x.lineWidth = 3; roundRectPath(x, 56, 56, S - 112, S - 112, 46); x.stroke();
  x.direction = "rtl"; x.textAlign = "center";

  x.fillStyle = accent; x.font = `600 32px ${F.tajawal}`;
  x.fillText("روضة · مجالس ودروس الذكر", S / 2, 158);

  // Badges row: gender + type(s), centered.
  const badges = [{ t: women ? "للنساء" : "للجميع", bg: accent, fg: "#ffffff" }];
  for (const tp of (Array.isArray(l.types) ? l.types : [])) {
    const online = tp === "اونلاين";
    badges.push({ t: tp, bg: online ? "#dbe7f0" : "#e2ece7", fg: online ? "#3f5f70" : "#3e5a4e" });
  }
  x.font = `700 28px ${F.tajawal}`;
  const bw = badges.map((b) => x.measureText(b.t).width + 46);
  const btotal = bw.reduce((a, b) => a + b, 0) + 16 * (badges.length - 1);
  let bx = S / 2 - btotal / 2;
  for (let i = 0; i < badges.length; i++) {
    x.fillStyle = badges[i].bg; roundRectPath(x, bx, 196, bw[i], 54, 27); x.fill();
    x.fillStyle = badges[i].fg; x.fillText(badges[i].t, bx + bw[i] / 2, 232);
    bx += bw[i] + 16;
  }

  x.fillStyle = "#1B3B2B"; x.font = `700 58px ${F.amiri}`;
  let ty = drawWrapped(x, l.title || "", S / 2, 352, S - 260, 76);
  if (l.teacher) { x.fillStyle = "#4F7263"; x.font = `600 40px ${F.tajawal}`; x.fillText(`مع ${l.teacher}`, S / 2, ty + 26); ty += 92; }

  x.strokeStyle = "#e7ddd8"; x.lineWidth = 2; x.beginPath(); x.moveTo(220, ty); x.lineTo(S - 220, ty); x.stroke(); ty += 82;

  x.fillStyle = "#334155"; x.font = `500 40px ${F.tajawal}`;
  const dt = l.day + (l.lesson_date ? ` — ${fmtDate(l.lesson_date)}` : (l.is_recurring ? " (أسبوعي)" : ""));
  x.fillText(dt, S / 2, ty); ty += 62;
  if (l.time) { x.fillText(`${l.time} · بتوقيت الكويت`, S / 2, ty); ty += 62; }
  const loc = [l.area, l.location].filter(Boolean).join(" · ");
  if (loc) { x.font = `500 36px ${F.tajawal}`; x.fillStyle = "#475569"; ty = drawWrapped(x, loc, S / 2, ty, S - 300, 52); ty += 8; }
  const contact = [l.instagram ? `@${String(l.instagram).replace(/^@/, "")}` : "", l.phone ? String(l.phone) : ""].filter(Boolean).join("  ·  ");
  if (contact) { x.fillStyle = "#8792a3"; x.font = `400 32px ${F.tajawal}`; x.direction = "ltr"; x.fillText(fit(x, contact, S - 300), S / 2, ty); x.direction = "rtl"; }

  x.fillStyle = "#1B3B2B"; x.font = `700 42px ${F.tajawal}`; x.fillText("شبكة أمة الإسلام", S / 2, S - 152);
  x.fillStyle = "#94A3B8"; x.font = `400 28px ${F.tajawal}`; x.fillText("muslimummah.app", S / 2, S - 108);
  x.fillText("صدقة جارية عن علي عبد العزيز الصدّيقي رحمه الله", S / 2, S - 68);

  c.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], "rawdah-lesson.png", { type: "image/png" });
    const payload = { files: [file], text: lessonText(l) };
    if (navigator.canShare && navigator.canShare(payload)) {
      try { await navigator.share(payload); return; } catch { return; }
    }
    const url = URL.createObjectURL(blob);
    const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIOS) { window.open(url, "_blank"); }
    else {
      const a = document.createElement("a"); a.href = url; a.download = "rawdah-lesson.png";
      document.body.appendChild(a); a.click(); a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 8000);
  }, "image/png");
}

function wrapLines(x, text, maxW) {
  const words = String(text).split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
// Truncate text with an ellipsis so it fits within maxW (set the font before calling).
function fit(x, text, maxW) {
  let t = String(text);
  if (x.measureText(t).width <= maxW) return t;
  while (t.length > 1 && x.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}
// Two-column card: title+teacher on the right, badges + time/place + contact on
// the left — so cards are shorter and more lessons fit per image.
function rowHeight(x, l, S) {
  const cardW = S - 120;
  const rightMaxW = Math.round(cardW * 0.51), leftMaxW = Math.round(cardW * 0.39);
  x.font = `700 34px ${F.amiri}`;
  const titleLines = Math.min(2, wrapLines(x, l.title || "", rightMaxW).length || 1);
  const rightH = titleLines * 40 + (l.teacher ? 32 : 0);
  x.font = `400 25px ${F.tajawal}`;
  const info = [l.time, l.area, l.location].filter(Boolean).join("  ·  ");
  const infoN = info ? Math.min(2, wrapLines(x, info, leftMaxW).length) : 0; // place name wraps instead of truncating
  const leftH = 34 + infoN * 30 + ((l.instagram || l.phone) ? 28 : 0);
  return 40 + Math.max(rightH, leftH) + 24;
}
function drawScheduleRow(x, l, top, S) {
  const women = genderOf(l) === "نساء";
  const accent = women ? "#b58d88" : "#5a7a8a";
  const tint = women ? "#fbf1f3" : "#eef4fa";
  const cardX = 60, cardW = S - 120;
  const slot = rowHeight(x, l, S) - 16;
  const rightMaxW = Math.round(cardW * 0.51), leftMaxW = Math.round(cardW * 0.39);
  const xR = cardX + cardW - 34, xL = cardX + 34;
  x.fillStyle = tint; roundRectPath(x, cardX, top, cardW, slot, 22); x.fill();
  x.fillStyle = accent; roundRectPath(x, cardX + cardW - 12, top + 12, 7, slot - 24, 4); x.fill();
  x.direction = "rtl";
  // LEFT column: badges (gender + types) on top, then time·area·location (wraps to
  // 2 lines so the mosque/place name is never truncated), then contact
  let px = xL;
  const badges = [{ t: women ? "للنساء" : "للجميع", bg: accent, fg: "#ffffff" }];
  for (const tp of (Array.isArray(l.types) ? l.types : [])) {
    const online = tp === "اونلاين";
    badges.push({ t: tp, bg: online ? "#dbe7f0" : "#e2ece7", fg: online ? "#3f5f70" : "#3e5a4e" });
  }
  for (const b of badges) {
    x.font = `700 21px ${F.tajawal}`;
    const w = x.measureText(b.t).width + 26;
    x.fillStyle = b.bg; roundRectPath(x, px, top + 16, w, 32, 16); x.fill();
    x.fillStyle = b.fg; x.textAlign = "center"; x.fillText(b.t, px + w / 2, top + 38);
    px += w + 8;
  }
  x.textAlign = "left";
  let ly = top + 72;
  x.fillStyle = "#475569"; x.font = `400 25px ${F.tajawal}`;
  const info = [l.time, l.area, l.location].filter(Boolean).join("  ·  ");
  const infoLines = info ? wrapLines(x, info, leftMaxW).slice(0, 2) : [];
  for (const ln of infoLines) { x.fillText(ln, xL, ly); ly += 30; }
  const contact = [l.instagram ? `@${String(l.instagram).replace(/^@/, "")}` : "", l.phone ? String(l.phone) : ""].filter(Boolean).join(" · ");
  if (contact) { x.fillStyle = "#94a3b8"; x.font = `400 23px ${F.tajawal}`; x.direction = "ltr"; x.fillText(fit(x, contact, leftMaxW), xL, ly); x.direction = "rtl"; } // ltr keeps the @ in front of the name
  // RIGHT column: title (up to 2 lines) + teacher
  x.textAlign = "right";
  x.fillStyle = "#1B3B2B"; x.font = `700 34px ${F.amiri}`;
  const lines = wrapLines(x, l.title || "", rightMaxW).slice(0, 2);
  let ry = top + 40;
  for (const ln of lines) { x.fillText(ln, xR, ry + 32); ry += 40; }
  if (l.teacher) { x.fillStyle = "#4F7263"; x.font = `600 26px ${F.tajawal}`; x.fillText(fit(x, `مع ${l.teacher}`, rightMaxW), xR, ry + 26); }
}
function scheduleDate(day, list) {
  const dated = (list || []).find((l) => l.lesson_date && l.day === day && !l.is_recurring);
  if (dated) { try { return new Date(`${dated.lesson_date}T00:00:00`); } catch { /* ignore */ } }
  const idx = DAYS.indexOf(day); const now = new Date();
  if (idx < 0) return now;
  const d = new Date(now); d.setDate(now.getDate() + ((idx - now.getDay() + 7) % 7)); return d;
}
function drawScheduleHeader(x, day, dateObj, S) {
  x.fillStyle = "#FDFBF7"; x.fillRect(0, 0, S, 1920);
  x.fillStyle = "#1B3B2B"; x.fillRect(0, 0, S, 188);
  x.textAlign = "center"; x.direction = "rtl";
  x.fillStyle = "#a8c3b4"; x.font = `500 28px ${F.tajawal}`; x.fillText("روضة · مجالس ودروس الذكر", S / 2, 54);
  x.fillStyle = "#FDFBF7"; x.font = `700 50px ${F.tajawal}`; x.fillText(day, S / 2, 114);
  let sub = "";
  try {
    const g = new Intl.DateTimeFormat("ar-u-nu-latn", { day: "numeric", month: "long" }).format(dateObj);
    const h = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "long" }).format(dateObj);
    sub = `${g} · ${h}`;
  } catch { /* ignore */ }
  if (sub) { x.fillStyle = "#c9dcd0"; x.font = `500 30px ${F.tajawal}`; x.fillText(sub, S / 2, 158); }
  // «The Prophet ﷺ said» (attribution on top only) + the hadith of Rawdah.
  x.fillStyle = "#6f8d7f"; x.font = `600 26px ${F.tajawal}`;
  x.fillText("قال رسول الله ﷺ:", S / 2, 230);
  x.fillStyle = "#1B3B2B"; x.font = `700 33px ${F.amiri}`;
  x.fillText("«إذا مَرَرْتُم برياضِ الجنةِ فارْتَعُوا»", S / 2, 278);
  x.fillStyle = "#6f8d7f"; x.font = `500 24px ${F.tajawal}`;
  x.fillText("قيل: وما رياضُ الجنة؟ قال: «حِلَقُ الذِّكْر» — رواه الترمذي", S / 2, 318);
  x.strokeStyle = "#e4dbd3"; x.lineWidth = 2; x.beginPath(); x.moveTo(150, 348); x.lineTo(S - 150, 348); x.stroke();
}
function drawScheduleFooter(x, S, page, total) {
  const H = 1920;
  x.textAlign = "center"; x.direction = "rtl";
  if (total > 1) { x.fillStyle = "#94A3B8"; x.font = `400 24px ${F.tajawal}`; x.fillText(`${page} / ${total}`, S / 2, H - 150); }
  x.fillStyle = "#94A3B8"; x.font = `400 26px ${F.tajawal}`; x.fillText("جميع الأوقات بتوقيت الكويت (GMT+3)", S / 2, H - 96);
  x.fillStyle = "#1B3B2B"; x.font = `700 32px ${F.tajawal}`; x.fillText("شبكة أمة الإسلام · muslimummah.app", S / 2, H - 50);
}
async function shareScheduleImage(day, list) {
  F = await loadCanvasFonts();
  const S = 1080, H = 1920, START = 376, MAXY = H - 170;
  const dateObj = scheduleDate(day, list);
  const m = document.createElement("canvas").getContext("2d");
  const pages = []; let cur = []; let y = START;
  for (const l of list) {
    const h = rowHeight(m, l, S);
    if (y + h > MAXY && cur.length) { pages.push(cur); cur = []; y = START; }
    cur.push(l); y += h;
  }
  if (cur.length) pages.push(cur);

  const files = [];
  for (let p = 0; p < pages.length; p++) {
    const c = document.createElement("canvas"); c.width = S; c.height = H;
    const x = c.getContext("2d");
    drawScheduleHeader(x, day, dateObj, S);
    let yy = START;
    for (const l of pages[p]) { drawScheduleRow(x, l, yy, S); yy += rowHeight(x, l, S); }
    drawScheduleFooter(x, S, p + 1, pages.length);
    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
    if (blob) files.push(new File([blob], `rawdah-${day}-${p + 1}.png`, { type: "image/png" }));
  }
  if (!files.length) return;
  const caption = `🌿 جدول دروس ${day} — روضة · شبكة أمة الإسلام\nجميع الأوقات بتوقيت الكويت\n\n${RAWDAH_INVITE}`;
  if (navigator.canShare && navigator.canShare({ files, text: caption })) {
    try { await navigator.share({ files, text: caption }); return; } catch { return; }
  }
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  for (const f of files) {
    const url = URL.createObjectURL(f);
    if (isIOS) { window.open(url, "_blank"); }
    else { const a = document.createElement("a"); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }
    setTimeout(() => URL.revokeObjectURL(url), 8000);
  }
}

const chip = (active) =>
  `px-4 py-2 rounded-full text-sm font-medium transition-all border ${
    active ? "bg-pinebtn text-cream border-pine-800" : "bg-white text-slate-500 border-pearl-300 hover:border-sage-300"
  }`;

export default function Rawdah({ lang = "ar" }) {
  const en = lang === "en";
  const tr = (ar, e) => (en ? e : ar);
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState("");
  const [day, setDay] = useState(todayName());
  const [gender, setGender] = useState("all");

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await db.from("lessons").select("*").eq("is_published", true).order("time", { ascending: true });
        if (error) throw error;
        // Remove duplicate rows (same lesson entered 2–3 times) — keep first.
        const seen = new Set();
        const todayKw = new Date(Date.now() + 3 * 3600 * 1000).toISOString().split("T")[0]; // Kuwait date
        // Show ONE week only: today + the next 6 days = each weekday once. (Using +7
        // included next week's same weekday too, so the schedule looked like two weeks.)
        const horizonKw = new Date(Date.now() + 3 * 3600 * 1000 + 6 * 86400 * 1000).toISOString().split("T")[0];
        const rows = (data || []).filter((l) => {
          if (l.is_paused) return false; // hide temporarily-paused recurring lessons
          // Hide ended lessons (dated, non-recurring, already passed) — don't rely on DB cleanup.
          if (!l.is_recurring && l.lesson_date && l.lesson_date < todayKw) return false;
          // Hide dated lessons beyond this week — they appear a week before.
          if (!l.is_recurring && l.lesson_date && l.lesson_date > horizonKw) return false;
          // Normalized key (title+teacher+day) collapses spelling/format variants.
          const key = `${normalizeText(l.title)}|${normalizeText(l.teacher)}|${l.day}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setLessons(rows);
        // Default to today; if today has no lessons, jump to the next upcoming day that does.
        const td = todayName();
        if (!rows.some((l) => l.day === td)) {
          const ti = DAYS.indexOf(td);
          const ordered = ti >= 0 ? [...DAYS.slice(ti), ...DAYS.slice(0, ti)] : DAYS;
          const firstDay = ordered.find((dn) => rows.some((l) => l.day === dn));
          if (firstDay) setDay(firstDay);
        }
      } catch {
        setErr(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const daysWithLessons = useMemo(() => {
    const ti = DAYS.indexOf(todayName());
    const ordered = ti >= 0 ? [...DAYS.slice(ti), ...DAYS.slice(0, ti)] : DAYS;
    return ordered.filter((dn) => lessons.some((l) => l.day === dn));
  }, [lessons]);
  const searching = q.trim().length > 0;
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    let out = lessons;
    if (gender !== "all") out = out.filter((l) => genderOf(l) === gender);
    if (searching) {
      out = out.filter((l) => [l.title, l.teacher, l.area, l.location].filter(Boolean).some((f) => f.toLowerCase().includes(term)));
    } else {
      out = out.filter((l) => l.day === day);
    }
    // Sort by real time-of-day (handles ٤:٣٠ م / 10:00 ص / بعد المغرب…).
    return [...out].sort((a, b) => parseTime(a.time) - parseTime(b.time));
  }, [lessons, q, day, gender, searching]);

  return (
    <section className="py-14 md:py-20 bg-pearl-50 scroll-mt-24 min-h-screen">
      <div className="max-w-4xl mx-auto px-6">
        <SectionHead icon={Sprout} kicker={tr("مجالس ودروس الذكر", "Lessons & Dhikr Gatherings")} title={tr("روضة", "Rawdah")}
          desc={tr("دليل أسبوعي لمجالس ودروس الذكر — بحث وتصفية حسب اليوم والفئة.", "A weekly guide to lessons and dhikr gatherings. Search, or filter by day and audience.")} />

        <div className="mb-7 text-center rounded-2xl border border-pearl-200 bg-white px-6 py-5">
          {lang === "ar" ? (
            <p className="font-quran text-lg md:text-2xl text-sage-600 leading-loose">
              «إذا مَرَرْتُم برياضِ الجنةِ فارْتَعُوا». قيل: وما رياضُ الجنة؟ قال: «حِلَقُ الذِّكْر».
            </p>
          ) : (
            // Published English translation of Jami` at-Tirmidhi 3510 (sunnah.com/tirmidhi:3510).
            <p className="text-lg md:text-xl text-sage-600 leading-relaxed">
              “When you pass by the gardens of Paradise, then feast.” They said: “And what are the gardens of Paradise?” He said: “The circles of remembrance.”
            </p>
          )}
          <p className="text-xs text-slate-400 mt-2">{tr("رواه الترمذي", "Jami` at-Tirmidhi 3510")}</p>
        </div>

        <input
          value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={tr("ابحثي باسم الداعية أو العنوان أو المنطقة أو المسجد…", "Search in Arabic: speaker, title, area or mosque…")}
          className="w-full px-5 py-3.5 rounded-xl border border-pearl-300 bg-white text-ink outline-none focus:border-sage-300 transition-colors mb-6"
        />

        {/* Primary filter: audience */}
        <div className="flex flex-wrap gap-2 mb-3">
          {[["all", tr("الكل", "All")], ["نساء", tr("دروس النساء", "Women's lessons")]].map(([val, label]) => (
            <button key={val} onClick={() => setGender(val)} className={chip(gender === val)}>{label}</button>
          ))}
        </div>

        {gender === "نساء" && (
          <div className="mb-5 rounded-xl border px-4 py-3 text-sm leading-relaxed bg-[#fbf1f3] dark:bg-white border-[#eddada] dark:border-pearl-200 text-[#7a5252] dark:text-ink">
            {en ? (
              <>🔒 These circles are <strong>for women only</strong>. Men may not enter and recording is not allowed, to protect voices and privacy.</>
            ) : (
              <>🔒 مجالس الذكر التي تقدّمها الداعيات <strong>للنساء فقط</strong> — لا يُسمح للرجال بالدخول، ولا يُسمح بتسجيل المحاضرات؛ حفظًا للأصوات والخصوصية.</>
            )}
          </div>
        )}

        {!searching && (
          <div className="flex flex-wrap gap-2 mb-8">
            {daysWithLessons.map((dn) => (
              <button key={dn} onClick={() => setDay(dn)} className={chip(day === dn)}>{dayLabel(dn, en)}</button>
            ))}
          </div>
        )}

        {searching && (
          <p className="text-sm text-slate-500 mb-6">
            {results.length
              ? tr(`وجدنا ${results.length} نتيجة لـ «${q}»`, `Results for “${q}”: ${results.length}`)
              : tr(`لا توجد نتائج لـ «${q}»`, `No results for “${q}”`)}
          </p>
        )}

        <p className="text-xs text-slate-400 mb-4 flex items-center gap-1.5">
          <Clock size={13} /> {tr("جميع الأوقات بتوقيت الكويت (GMT+3)", "All times are Kuwait time (GMT+3). Lesson details are shown in Arabic, as announced.")}
        </p>

        {loading ? (
          <p className="text-center text-slate-500 py-16">{tr("جارٍ التحميل…", "Loading…")}</p>
        ) : err ? (
          <p className="text-center text-slate-500 py-16">{tr("تعذّر تحميل الدروس الآن.", "Couldn't load the lessons right now.")}</p>
        ) : results.length === 0 ? (
          <p className="text-center text-slate-500 py-16">{tr("لا توجد دروس مطابقة.", "No matching lessons.")}</p>
        ) : (
          <>
            {!searching && (
              <div className="mb-4">
                <button type="button" onClick={() => shareScheduleImage(day, results)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-cream bg-sage-600 hover:bg-sage-700 transition-colors">
                  <Share2 size={15} /> {tr(`مشاركة جدول ${day} كصورة`, `Share ${dayLabel(day, true)}'s schedule as an image (Arabic)`)}
                </button>
              </div>
            )}
            <div className="grid gap-5">
              {results.map((l) => <Card key={l.id} l={l} showDay={searching} lang={lang} />)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Card({ l, showDay, lang = "ar" }) {
  const en = lang === "en";
  const tr = (ar, e) => (en ? e : ar);
  const women = genderOf(l) === "نساء";
  const maps = l.location ? `https://maps.google.com/?q=${encodeURIComponent((l.location || "") + " " + (l.area || ""))}` : null;
  const waNum = waNumber(l.phone);
  const wa = waNum ? `https://wa.me/${waNum}` : null;
  // Normalize the Telegram value so a bare handle (e.g. "umabdulkarim" or
  // "@umabdulkarim" or "t.me/...") becomes a full https link — otherwise it
  // resolves relative to the site and 404s.
  const tg = (() => {
    const v = l.telegram_link ? String(l.telegram_link).trim() : "";
    if (!v) return null;
    if (/^https?:\/\//i.test(v)) return v;
    if (/^t\.me\//i.test(v)) return `https://${v}`;
    return `https://t.me/${v.replace(/^@/, "")}`;
  })();
  // When no Zoom link is set, send people straight to the organizer (da‘iyah /
  // sponsor) to request it — a ready WhatsApp message — instead of a channel
  // where the link is hard to find. Falls back to Instagram, then the group.
  const askMsg = `السلام عليكم، أرجو تزويدي برابط زوم لدرس «${l.title || "الدرس"}»${l.day ? ` (${l.day}${l.time ? " " + l.time : ""})` : ""}. جزاكم الله خيرًا.`;
  const askLink = wa
    ? `${wa}?text=${encodeURIComponent(askMsg)}`
    : tg
    ? tg
    : l.instagram
    ? `https://instagram.com/${l.instagram}`
    : l.channel_link || GROUP_LINK;
  // A dated, non-recurring lesson whose date has passed is "ended" (greyed out).
  // Ended = a dated, non-recurring lesson whose day has already passed (Kuwait date).
  const todayKw = new Date(Date.now() + 3 * 3600 * 1000).toISOString().split("T")[0];
  const ended = !!l.lesson_date && !l.is_recurring && l.lesson_date < todayKw;
  const tint = ended
    ? "bg-pearl-100 dark:bg-white opacity-70"
    : women ? "bg-[#fbf1f3] dark:bg-white" : "bg-[#eef4fa] dark:bg-white";
  const btn = "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors";
  const [showWarn, setShowWarn] = useState(false);
  return (
    <article className={`rounded-2xl p-5 border border-pearl-200 hover:shadow-pine transition-shadow ${tint}`}>
      <div className="flex flex-wrap items-center gap-1.5 mb-2">
        {ended ? (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-pearl-300 text-slate-500">{tr("انتهى", "Ended")}</span>
        ) : (
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold text-cream ${women ? "bg-[#b58d88]" : "bg-[#5a7a8a]"}`}>
            {women ? tr("للنساء", "Women") : tr("للجميع", "Everyone")}
          </span>
        )}
        {Array.isArray(l.types) && l.types.map((tp) => (
          <span key={tp} className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
            tp === "اونلاين" ? "bg-[#e6eef5] text-[#5a7a8a]" : "bg-sage-100 text-sage-700"
          }`}>{typeLabel(tp, en)}</span>
        ))}
      </div>
      <h3 className="text-lg font-bold text-ink leading-snug"><bdi>{l.title}</bdi></h3>
      {l.teacher && <p className="text-sage-600 font-semibold mt-1"><bdi>{l.teacher}</bdi></p>}
      <div className="flex items-center gap-2 mt-1.5 text-sm">
        <span className="font-bold text-pine-800">{dayLabel(l.day, en)}</span>
        {l.lesson_date && <span className="text-slate-400">— {fmtDate(l.lesson_date)}</span>}
        {l.is_recurring && <span className="text-xs text-sage-600 font-medium">{tr("(أسبوعي)", "(weekly)")}</span>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-slate-500 mt-2.5">
        {l.time && <span className="flex items-center gap-1"><Clock size={14} /> <bdi>{timeLabel(l.time, en)}</bdi></span>}
        {l.area && <span className="flex items-center gap-1"><MapPin size={14} /> <bdi>{l.area}</bdi></span>}
        {l.location && <span className="flex items-center gap-1"><Building2 size={14} /> <bdi>{l.location}</bdi></span>}
      </div>
      {!ended && (
        <div className="flex flex-wrap gap-2 mt-4">
          {maps && (
            <a className={`${btn} border border-sage-300 text-sage-600 bg-white hover:bg-sage-100`} href={maps} target="_blank" rel="noopener noreferrer">
              <MapPin size={15} /> {tr("الموقع", "Location")}
            </a>
          )}
          {/* Zoom is the primary way to join. When an online lesson has no Zoom link, send
              people to the da‘iyah's own contact to request it — not the lesson
              channel where the link is hard to find. */}
          {l.zoom_link ? (
            women ? (
              <button type="button" onClick={() => setShowWarn(true)} className={`${btn} text-cream bg-sage-600 hover:bg-sage-700`}>
                <Video size={15} /> {tr("انضمي عبر زوم", "Join via Zoom")}
              </button>
            ) : (
              <a className={`${btn} text-cream`} style={{ background: "#5a7a8a" }} href={l.zoom_link} target="_blank" rel="noopener noreferrer">
                <Video size={15} /> {tr("انضم عبر زوم", "Join via Zoom")}
              </a>
            )
          ) : canAskForLink(l) && (
            <a className={`${btn} text-cream`} style={{ background: "#5a7a8a" }} href={askLink} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={15} /> {tr("تواصل مع الداعية للرابط", "Contact for the link")}
            </a>
          )}
          {l.instagram && (
            <a className={`${btn} border border-pearl-300 text-slate-500 bg-white hover:bg-pearl-100`} href={`https://instagram.com/${l.instagram}`} target="_blank" rel="noopener noreferrer">
              <Instagram size={15} /> @{l.instagram}
            </a>
          )}
          {tg && (
            <a className={`${btn} border border-pearl-300 text-slate-500 bg-white hover:bg-pearl-100`} href={tg} target="_blank" rel="noopener noreferrer">
              <Send size={15} /> {tr("تيليجرام", "Telegram")}
            </a>
          )}
          {l.channel_link && (
            <a className={`${btn} border border-pearl-300 text-slate-500 bg-white hover:bg-pearl-100`} href={l.channel_link} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={15} /> {tr("القناة", "Channel")}
            </a>
          )}
          {wa && (
            <a className={`${btn} border border-pearl-300 text-slate-500 bg-white hover:bg-pearl-100`} href={wa} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={15} /> {tr("واتساب", "WhatsApp")}
            </a>
          )}
          <button type="button" onClick={() => shareLessonImage(l)}
            className={`${btn} border border-sage-300 text-sage-600 bg-white hover:bg-sage-100`}>
            <Share2 size={15} /> {tr("مشاركة كصورة", "Share as image (Arabic)")}
          </button>
        </div>
      )}

      {showWarn && (
        <div className="fixed inset-0 z-50 bg-pine-900/70 flex items-center justify-center p-4" onClick={() => setShowWarn(false)} dir={en ? "ltr" : "rtl"}>
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-pine-lg" onClick={(e) => e.stopPropagation()}>
            <h4 className="text-lg font-bold text-[#b58d88] mb-1">🌸 {en ? "Women-only lesson" : "درس للنساء فقط"}</h4>
            <p className="text-sm text-slate-500 mb-3">{en ? "Before joining, please observe the following:" : "قبل الدخول، الرجاء الالتزام بالشروط التالية:"}</p>
            <ul className={`text-sm text-ink space-y-2 leading-relaxed list-disc ${en ? "pl-5" : "pr-5"}`}>
              {en ? (
                <>
                  <li>Men are not permitted to enter.</li>
                  <li>Join with your real (clear) name for attendance verification.</li>
                  <li>Recording the lesson or extracting the audio is not allowed.</li>
                  <li>Do not post any links in the chat.</li>
                </>
              ) : (
                <>
                  <li>لا يحلّ للرجال الدخول.</li>
                  <li>الدخول بالاسم الصريح؛ للتحقّق من الحضور.</li>
                  <li>لا يُسمح بتسجيل الدرس أو إخراج الصوتيات.</li>
                  <li>عدم إدراج أي روابط في الدردشة.</li>
                </>
              )}
            </ul>
            <p className="text-xs text-slate-400 mt-3 font-quran">{en ? "“Believers are bound by their conditions.”" : "«المؤمنون على شروطهم»"}</p>
            <div className="flex gap-2 mt-5">
              <a href={l.zoom_link} target="_blank" rel="noopener noreferrer" onClick={() => setShowWarn(false)}
                className={`${btn} text-cream bg-sage-600 hover:bg-sage-700`}>
                <Video size={15} /> {en ? "I agree — enter" : "أوافق وأدخل"}
              </a>
              <button type="button" onClick={() => setShowWarn(false)}
                className={`${btn} border border-pearl-300 text-slate-500 bg-white hover:bg-pearl-100`}>
                {en ? "Cancel" : "إلغاء"}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
