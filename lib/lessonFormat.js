// Pure helpers for Rawdah lesson cards (no React), so they are easy to test.

const toLatinDigits = (s) =>
  String(s).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));

// WhatsApp number in international form. Lessons store either a local 8-digit
// Kuwaiti number or a full one (965…, +965…, 00965…), so add 965 only when missing.
export function waNumber(phone) {
  if (!phone) return null;
  let d = toLatinDigits(phone).replace(/\D/g, "").replace(/^00/, "");
  while (/^965965\d{8}$/.test(d)) d = d.slice(3);
  if (d.length === 8) return `965${d}`;
  return d.length >= 10 && d.length <= 15 ? d : null;
}

// "Ask for the Zoom link" makes sense only for lessons that have an online side.
// Untyped lessons count as online only when they have no physical place.
export function canAskForLink(l) {
  const types = Array.isArray(l.types) ? l.types : [];
  if (types.includes("اونلاين")) return true;
  return types.length === 0 && !l.location;
}

const DAY_EN = {
  "الأحد": "Sunday", "الاثنين": "Monday", "الثلاثاء": "Tuesday", "الأربعاء": "Wednesday",
  "الخميس": "Thursday", "الجمعة": "Friday", "السبت": "Saturday",
};
export const dayLabel = (day, en) => (en && DAY_EN[day]) || day;

const TYPE = {
  "اونلاين": { ar: "🖥️ اونلاين", en: "🖥️ Online" },
  "حضوري": { ar: "🕌 حضوري", en: "🕌 In person" },
  "مسجل": { ar: "مسجل", en: "Recorded" },
};
export const typeLabel = (tp, en) => (TYPE[tp] ? TYPE[tp][en ? "en" : "ar"] : tp);

const TIME_WORDS = [
  [/(?:بعد|عقب)/g, "After"], [/قبل/g, "Before"], [/صلاة/g, ""],
  [/الفجر/g, "Fajr"], [/الشروق|الإشراق|الاشراق/g, "sunrise"], [/الضحى/g, "Duha"], [/الظهر/g, "Dhuhr"],
  [/العصر/g, "Asr"], [/المغرب/g, "Maghrib"], [/العشاء/g, "Isha"], [/الجمعة/g, "Jumu'ah"],
  [/صباح[اًا]*|ص(?=\s|$|\.)/g, "AM"], [/مساء[ًا]*|م(?=\s|$|\.)/g, "PM"],
  [/ظهر[ًا]*|ظ(?=\s|$|\.)/g, "PM"], [/بتوقيت الكويت/g, "Kuwait time"],
  [/(?:من )?الساعة/g, ""], [/إلى|الى|حتى/g, "–"],
];
// English time label; returns the stored text untouched if any Arabic is left over.
export function timeLabel(time, en) {
  if (!en || !time) return time;
  let s = toLatinDigits(time);
  for (const [re, w] of TIME_WORDS) s = s.replace(re, w);
  s = s.replace(/\s+/g, " ").trim();
  return /[\u0600-\u06FF]/.test(s) ? time : s;
}
