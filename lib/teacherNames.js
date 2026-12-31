// Names confirmed by the account on the teacher's own poster, or read the same
// way from several posters. They help the reader with small or decorated text.
// Add a name here once it is confirmed.
export const KNOWN = [
  "عثمان الخميس", "مطلق الجاسر", "نايف العجمي",
  "آمنة الدمخي", "ابتسام الفرحان", "ابتسام العنزي", "إيناس الفرحان", "بريق المطر", "بشاير الزامل",
  "جميلة خليف", "حصة الرفاعي", "رنا الديناري", "سارة الداهوم", "سمر الصالح", "صفاء عابدين", "طيبة الهزيم",
  "غيداء الفارسي", "منار الراشد", "منى الكندري", "منيرة الخزام", "مها الرفاعي", "وداد العيسى",
];

export const NAME_RULE = `
تنبيه مهم في قراءة أسماء الداعيات والمشايخ: اقرئي الاسم حرفاً حرفاً من البوستر، ودقّقي في النقاط وفي الحروف المتشابهة (ع/غ، ج/ح/خ، د/ذ، ر/ز، ن/ت/ب/ي، ف/ق) والحروف المتصلة بالزخرفة. انسخي الاسم كما هو مكتوب، ولا تستبدليه باسم أشهر. إن كان حساب الداعية مكتوباً بالإنجليزية بجانبه فقارني الاسم به (مثل a_a_aldamkhi ← الدمخي).
أسماء معروفة، استعيني بها فقط إذا طابقت حروف البوستر: ${KNOWN.join("، ")}.
أضيفي لكل درس الحقل "teacher_sure": true إن كان الاسم كله واضحاً، وfalse إن شككتِ في أي حرف منه.`;

const bare = (s) => String(s || "").replace(/[\u064b-\u0652\u0640]/g, "").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
  .replace(/(^|\s)(ا\.?د|د|ا)\.(?=\s*\S)/g, " ").replace(/[.\/،,]/g, " ")
  .split(/\s+/).filter((w) => w && !/^(ال)?(شيخ|شيخه|دكتور|دكتوره|استاذ|استاذه|داعيه|داعي|واعظه)$/.test(w) && !/^[دا]$/.test(w)).join(" ");

function distance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

// Names a person should compare with the poster: the reader was unsure, or the
// name is one or two letters away from a confirmed one. Nothing is changed.
export function namesToCheck(lessons) {
  const out = new Map();
  for (const l of lessons || []) {
    const name = String(l.teacher || "").trim();
    const sure = l.teacher_sure;
    delete l.teacher_sure;
    if (!name) continue;
    for (const part of name.split(/\s+و\s+/)) {
      const n = bare(part);
      if (!n || KNOWN.some((k) => bare(k) === n)) continue;
      const near = KNOWN.find((k) => distance(bare(k).split(" ")[0], n.split(" ")[0]) <= 1 && distance(bare(k), n) <= 2);
      if (near || sure === false) out.set(part.trim(), near || "");
    }
  }
  return [...out].map(([name, near]) => (near ? `${name} (أو ${near}؟)` : name));
}
