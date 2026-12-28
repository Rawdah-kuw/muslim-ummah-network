// Posters print times in Arabic digits, where zero is a small dot (٠) that the
// image reader can miss: «١٠:٣٠ ص» comes back as "1:30 ص". No class is held
// between midnight and 4 am (night prayers aside), so such a time is a misread.
export const TIME_RULE = `
تنبيه مهم في قراءة الوقت: الصفر في الأرقام العربية نقطة صغيرة (٠) يسهل أن تفوتك. «١٠:٣٠» هي 10:30 وليست 1:30، و«١٠:٠٠» هي 10:00 وليست 1:00. دقّقي في الرقم الذي بعد ١: هل هو نقطة (٠ = صفر) أم ١ أم ٢؟ ولا يوجد درس بين 12:00 ليلاً و4:00 فجراً، فإن قرأتِ وقتاً كهذا فأعيدي قراءته من البوستر، وإن بقي الشك فاتركيه "".`;

const NIGHT = /قيام|تهجد|سحور|السحر/;

// Returns { time, fixed, unsure }. 1:xx am → 10:xx am; any other time in the
// small hours is cleared, so the class waits as a draft for a person to fill in.
export function checkTime(time, title = "") {
  const s = String(time || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString());
  const m = s.match(/^\s*(\d{1,2})(?::(\d{2}))?\s*(ص|صباح[اً]*|am)(?![\u0621-\u064a])/i);
  if (!m || NIGHT.test(title)) return { time };
  const h = +m[1];
  if (h === 1) return { time: s.replace(/^\s*1/, "10"), fixed: true };
  if (h === 12 || h < 4) return { time: "", unsure: true };
  return { time };
}

// Applies checkTime to every extracted lesson; returns how many were changed.
export function checkLessonTimes(lessons) {
  let fixed = 0, unsure = 0;
  for (const l of lessons || []) {
    const r = checkTime(l.time, l.title);
    if (r.fixed) fixed++;
    if (r.unsure) unsure++;
    if (r.fixed || r.unsure) l.time = r.time;
  }
  return { fixed, unsure };
}
