import { createClient } from "@supabase/supabase-js";
import { decodeQrUrl, applyQrToLesson } from "@/lib/qr";
import { TIME_RULE, checkLessonTimes } from "@/lib/lessonTime";
import { NAME_RULE, namesToCheck } from "@/lib/teacherNames";
import { readPoster } from "@/lib/posterReader";
import { waitUntil } from "@vercel/functions";

export const runtime = "nodejs";
export const maxDuration = 300;

const SUPA_URL = process.env.SUPABASE_URL || "https://buvsgjiqtaftyexjvyzw.supabase.co";
const SERVICE = process.env.SUPABASE_SERVICE_KEY;
const TG = process.env.TELEGRAM_BOT_TOKEN;
const DAYS_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

const PROMPT = `أنتِ خبيرة متخصصة في تحليل بوسترات الدروس الدينية في الكويت. استخرجي معلومات الدروس بدقة عالية.

اقرئي كل النصوص (العناوين، الزوايا، الأسفل، بجانب الأيقونات، الوسوم الملوّنة).

حدّدي عدد الدروس: درس واحد → عنصر واحد؛ جدول فيه عدة دروس/معلمين → عنصر لكل درس. اجعلي is_recurring=true فقط للدرس الأسبوعي المفتوح الذي يقول «كل [يوم]» أو «أسبوعياً» بلا تاريخ نهاية (يتكرّر كل أسبوع، واترك lesson_date و date_from و date_to فارغة)؛ وإلا is_recurring=false. أما السلسلة الواحدة بأيام محددة ومدى («كل اثنين وثلاثاء حتى ١٠ أكتوبر»، أو «من ٥ إلى ٢٠ أكتوبر») فاجعليها **عنصراً واحداً** مع days (كل الأيام) وdate_from وdate_to، والنظام يولّد تلقائياً درساً مؤرّخاً لكل يوم في المدى — فاحسبي التواريخ صحيحةً بناءً على تاريخ اليوم المذكور أدناه.

الحقول لكل درس:
▪ title: عنوان الدرس بدون اسم الداعية. وفي الدروس اليومية أو السلاسل المستمرة اكتبي اسم السلسلة أو الكتاب العام فقط (مثل «شرح تفسير السعدي») دون تحديد جزء اليوم (السورة/الصفحة/رقم الحديث) لأنه يتغيّر أسبوعياً.
▪ teacher: اسم الداعية مع اللقب. عدة معلمين اربطيهم بـ«و».
▪ gender: "نساء" إن كانت الداعية امرأة أو الدرس للنساء؛ "رجال" إن كان الداعية رجلاً أو الدرس للجميع. (الشيخة/الدكتورة/الأستاذة/الواعظة/الباحثة/المعلمة → نساء) و(الشيخ/الدكتور/الأستاذ → رجال). إن لم يتّضح "نساء".
▪ day: واحد من: الأحد، الاثنين، الثلاثاء، الأربعاء، الخميس، الجمعة، السبت.
▪ time: بأرقام إنجليزية مثل "4:30 م" أو "بعد صلاة المغرب".
▪ area: منطقة الكويت فقط أو "".
▪ location: اسم المسجد كاملاً مع رقم القطعة إن وُجد أو "".
▪ types: array من: "حضوري"، "اونلاين"، "مسجل".
▪ instagram: حساب الداعية أو الدرس نفسه فقط، بدون @. لا تأخذيه من حساب المصمّم أو الجهة المنظِّمة أو أي شخص آخر ظاهر في البوستر، واربطي كل حساب بالداعية الصحيحة إن تعدّد المعلّمون. إن لم تتأكّدي أنه يخص الداعية اتركيه "".
▪ phone: أرقام فقط بالإنجليزية أو "".
▪ channel_link: رابط قناة/قروب واتساب أو تلغرام أو "".
▪ zoom_link: رابط زوم كامل يبدأ https:// أو "".
▪ zoom_passcode: رمز الزوم أو "".
▪ telegram_link: رابط تيليجرام كامل (t.me/…) إن وُجد أو "".
▪ lesson_date: تاريخ YYYY-MM-DD إن وُجد أو "".
▪ is_recurring: اجعليه false دائماً (خاصية التكرار متوقفة).
▪ days: مصفوفة كل أيام السلسلة إن كانت عدة أيام لنفس الدرس («الأيام: الاثنين • الثلاثاء»). وإن كان الدرس **يومياً** («يومياً»، «كل يوم»، «daily») فاجعليها كل الأيام السبعة: ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"]. وإلا [].
▪ date_from / date_to: بداية ونهاية السلسلة بصيغة YYYY-MM-DD. إن ذُكرت نهاية فقط («حتى ١٠ أكتوبر») فاجعلي date_from = تاريخ اليوم. وإلا "".
مهم: السلسلة بعدة أيام ومدى = **عنصر واحد** مع days وdate_from وdate_to (لا تكرّري العنصر). التواريخ المفردة الصريحة ضعيها في lesson_date.

دقة عالية: كل حقل يجب أن يخص الدرس/الداعية الصحيحة تماماً. عند أي شك في حقل (اسم حساب، رقم، رابط، وقت) اتركيه "" بدل التخمين — الخطأ أسوأ من الفراغ.

تكملة منشور سابق: قد يكون هذا المنشور تكملةً لبوستر أُرسل قبله (مثلاً نصّ فيه روابط الزوم/تيليجرام/واتساب أو الوقت فقط، لنفس الدرس). في هذه الحالة استخرجي كل ما هو موجود فعلاً ولو كان جزئياً (الداعية/اليوم/الوقت/الروابط/المكان) واتركي الباقي "". لا تخترعي معلومات غير موجودة. الروابط غالباً تكون في النصوص، والأوقات والأماكن غالباً في الصور — لذا كل منشور قد يحمل جزءاً من الدرس. لا تردّي {"error":"ليس بوستر درس"} إلا إذا لم يكن للمنشور علاقة بدرس ديني إطلاقاً؛ أما إذا كان فيه ولو داعية أو يوم أو رابط لدرس، فاستخرجيه.

أرجعي JSON فقط بلا شرح:
{"lessons":[{"title":"","teacher":"","gender":"","day":"","days":[],"time":"","area":"","location":"","types":[""],"instagram":"","phone":"","channel_link":"","zoom_link":"","zoom_passcode":"","telegram_link":"","lesson_date":"","date_from":"","date_to":"","is_recurring":false}]}

إن لم يكن للمنشور علاقة بدرس ديني إطلاقاً → أرجعي {"error":"ليس بوستر درس"}.`;

const HONORIFICS = ["د", "ا", "الدكتور", "الدكتوره", "دكتور", "دكتوره", "الشيخ", "الشيخه",
  "شيخ", "شيخه", "الاستاذ", "الاستاذه", "استاذ", "استاذه", "الاخت", "الواعظه", "الداعيه",
  "المعلمه", "الباحثه"];
function normalizeText(s) {
  if (!s) return "";
  const t = String(s)
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d).toString())
    .replace(/[ً-ْ]/g, "").replace(/[إأآا]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[.،,؛:!؟"'()\-_]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return t.split(" ").filter((w) => w && !HONORIFICS.includes(w)).join(" ");
}
function nextDateForDay(day) {
  const idx = DAYS_AR.indexOf(day);
  if (idx < 0) return null;
  const now = new Date(Date.now() + 3 * 3600 * 1000);
  const diff = (idx - now.getUTCDay() + 7) % 7;
  const t = new Date(now); t.setUTCDate(now.getUTCDate() + diff);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}
function weekdayOf(d) {
  if (!d) return null;
  return DAYS_AR[new Date(d + "T00:00:00Z").getUTCDay()];
}
function todayKwIso() {
  const n = new Date(Date.now() + 3 * 3600 * 1000);
  return `${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, "0")}-${String(n.getUTCDate()).padStart(2, "0")}`;
}
function addDaysIso(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
function expandRange(row) {
  const days = Array.isArray(row.days) && row.days.length
    ? row.days.filter((d) => DAYS_AR.includes(d))
    : (row.day ? [row.day] : []);
  let from = row.date_from;
  let to = row.date_to;
  // Multi-day with no explicit range: only a DAILY lesson (all 7 weekdays, i.e.
  // «يومياً») repeats across weeks (next 6 weeks); any other several-days lesson
  // just fills the coming week so each of its days shows once — no week-repeat.
  if (days.length >= 2 && (!from || !to)) {
    from = from || todayKwIso();
    to = to || addDaysIso(from, days.length >= 7 ? 42 : 6);
  } else if (to && !from) {
    from = todayKwIso(); // bounded series with only an end date
  }
  if (!from || !to || !days.length) return [row];
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return [row];
  const out = [];
  const d = new Date(start);
  let guard = 0;
  while (d <= end && out.length < 60 && guard++ < 400) {
    const wd = DAYS_AR[d.getUTCDay()];
    if (days.includes(wd)) {
      const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
      out.push({ ...row, day: wd, lesson_date: iso, is_recurring: false });
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out.length ? out : [row];
}
function inferGender(teacher, title) {
  const s = `${teacher || ""} ${title || ""}`
    .replace(/[إأآا]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ");
  if (/(الشيخه|الدكتوره|الاستاذه|الواعظه|الباحثه|المعلمه|الداعيه|الاخت|المربيه|المدربه)/.test(s)) return "نساء";
  if (/(^|\s)ام\s/.test(s)) return "نساء";
  if (/للنساء|النساء فقط|نسائي/.test(s)) return "نساء";
  if (/(مريم|فاطمه|نوره|حصه|ساره|ابتسام|جميله|منيره|هيا|دلال|شيخه|موضي|بشاير|غريبه|امل|هدي|عائشه|خديجه|زينب|رقيه|اسماء|لطيفه|منال|صفاء|انفال|شيماء|وضحه|حنان|شهد|نجلاء|عبير)/.test(s)) return "نساء";
  if (/(الشيخ|الدكتور|الاستاذ|الداعي)(?!ه)/.test(s)) return "رجال";
  if (/(^|\s)(ابو|بن|ابن)\s/.test(s)) return "رجال";
  if (/(^|\s)عبد\s?ال/.test(s)) return "رجال";
  if (/(محمد|احمد|علي|عمر|خالد|يوسف|ابراهيم|صالح|سعد|فهد|ناصر|سلطان|بدر|طارق|زياد|حسن|حسين|عثمان|مشاري|عادل|وليد|ماجد|فيصل|عبدالله|سلمان)/.test(s)) return "رجال";
  return null;
}
function ensureDate(row) {
  if (row.is_recurring) { row.lesson_date = null; return; }
  if (!row.day) return;
  if (!row.lesson_date || weekdayOf(row.lesson_date) !== row.day) row.lesson_date = nextDateForDay(row.day);
}

async function tgApi(method, body) {
  return fetch(`https://api.telegram.org/bot${TG}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).then((r) => r.json()).catch(() => ({}));
}
async function reply(chatId, text) { try { await tgApi("sendMessage", { chat_id: chatId, text }); } catch { /* ignore */ } }

async function downloadPhoto(fileId) {
  const info = await fetch(`https://api.telegram.org/bot${TG}/getFile?file_id=${fileId}`).then((r) => r.json());
  const path = info?.result?.file_path;
  if (!path) return null;
  const bin = await fetch(`https://api.telegram.org/file/bot${TG}/${path}`);
  const buf = Buffer.from(await bin.arrayBuffer());
  return { data: buf.toString("base64"), mediaType: /\.png$/i.test(path) ? "image/png" : /\.webp$/i.test(path) ? "image/webp" : "image/jpeg" };
}

async function callClaude(content) {
  const parsed = await readPoster(content);
  if (!parsed) return { error: "claude-failed" };
  if (parsed.error) return { error: parsed.error };
  if (Array.isArray(parsed.lessons)) return { lessons: parsed.lessons };
  if (parsed.title) return { lessons: [parsed] };
  return { error: "no-lessons" };
}

// Fields that a follow-up post can COMPLETE on an existing lesson (a poster image
// carries the time/place; a text message carries the links — they complete each other).
const FILL = ["time", "area", "location", "instagram", "phone",
  "channel_link", "zoom_link", "zoom_passcode", "telegram_link"];

async function insertLessons(client, lessons) {
  const COLS = ["title", "teacher", "gender", "day", "time", "area", "location", "types",
    "instagram", "phone", "channel_link", "zoom_link", "zoom_passcode", "telegram_link",
    "lesson_date", "is_recurring", "is_paused", "is_published"];
  let inserted = 0, updated = 0, dup = 0, noDay = 0, noTitle = 0, recurring = 0;
  for (const raw of lessons.flatMap(expandRange)) {
    const row = {};
    for (const k of COLS) if (raw[k] !== undefined) row[k] = raw[k];
    if (!row.day) { noDay++; continue; } // no weekday → can't place it on the schedule
    if (!row.gender) row.gender = inferGender(row.teacher, row.title) || "نساء";
    // Only an open-ended weekly lesson («كل أربعاء») stays recurring — no date,
    // shows every week, never auto-removed. Anything with a specific date (incl.
    // rows expanded from a dated series) is a one-time entry.
    row.is_recurring = !!row.is_recurring && !row.lesson_date;
    ensureDate(row);
    const { data: existing } = await client.from("lessons").select("*").eq("day", row.day);
    const nt = normalizeText(row.title), nte = normalizeText(row.teacher);
    const rl = normalizeText(row.location), rtime = normalizeText(row.time);
    // Same gathering as an existing one on this day? Match by:
    //  • same place + same time  (a place can't host two lessons at once), or
    //  • same teacher + same time (a teacher can't be in two places at once), or
    //  • same teacher (a poster image + its follow-up text; one side may lack a title), or
    //  • same title.
    const match = (existing || []).find((ex) => {
      // Same date (or one side dateless) — never merge different dates of a series.
      if (ex.lesson_date && row.lesson_date && ex.lesson_date !== row.lesson_date) return false;
      const et = normalizeText(ex.title), ete = normalizeText(ex.teacher);
      const el = normalizeText(ex.location), etime = normalizeText(ex.time);
      if (rl && el && rl === el && rtime && etime && rtime === etime && ex.gender === row.gender) return true;
      if (nte && ete && nte === ete && rtime && etime && rtime === etime) return true;
      if (nte && ete && nte === ete) return (!nt || !et) ? true : nt === et;
      if (nt && et && nt === et) return true;
      return false;
    });
    if (match) {
      // Complete the existing card: fill only the fields it is still missing,
      // and give it a date if it was published without one (an error to fix).
      const upd = {};
      if (!match.title && row.title) upd.title = row.title;
      if (!match.teacher && row.teacher) upd.teacher = row.teacher;
      if (!match.lesson_date && row.lesson_date) upd.lesson_date = row.lesson_date;
      for (const k of FILL) if (row[k] && !match[k]) upd[k] = row[k];
      const title = upd.title || match.title, teacher = upd.teacher || match.teacher, time = upd.time || match.time;
      if (!match.is_published && title && teacher && time) upd.is_published = true;
      if (Object.keys(upd).length) {
        upd.updated_at = new Date().toISOString();
        await client.from("lessons").update(upd).eq("id", match.id);
        updated++;
      } else dup++; // matched an existing lesson with nothing new to add
      continue;
    }
    if (!row.title) { noTitle++; continue; } // a partial post with nothing to attach to
    row.is_published = !!(row.title && row.teacher && row.time); // auto-publish complete
    const { error } = await client.from("lessons").insert([row]);
    if (!error) { inserted++; if (row.is_recurring) recurring++; }
  }
  return { inserted, updated, dup, noDay, noTitle, recurring };
}

export async function POST(req) {
  // Verify the request really comes from Telegram.
  if (process.env.TELEGRAM_WEBHOOK_SECRET &&
      req.headers.get("x-telegram-bot-api-secret-token") !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return Response.json({ ok: false }, { status: 401 });
  }
  if (!TG || !SERVICE) return Response.json({ ok: true }); // not configured yet — ack silently

  let update;
  try { update = await req.json(); } catch { return Response.json({ ok: true }); }
  const msg = update.message || update.channel_post;
  if (!msg) return Response.json({ ok: true });
  const chatId = msg.chat?.id;

  // Restrict to allowed chats. If none configured, reveal the chat id to help setup.
  const allowed = (process.env.TELEGRAM_ALLOWED_CHAT || "").split(",").map((s) => s.trim()).filter(Boolean);
  console.log("RAWDAH_TG start", JSON.stringify({
    chatId, allowed, hasPhoto: !!(msg.photo && msg.photo.length), hasText: !!(msg.caption || msg.text),
    hasTG: !!TG, hasSERVICE: !!SERVICE, hasKey: !!process.env.ANTHROPIC_API_KEY,
  }));
  if (allowed.length === 0) {
    await reply(chatId, `مرحبًا 👋 معرّف هذه المحادثة هو:\n${chatId}\n\nأضيفيه في المتغيّر TELEGRAM_ALLOWED_CHAT في Vercel لتفعيل الإضافة التلقائية.`);
    return Response.json({ ok: true });
  }
  if (!allowed.includes(String(chatId))) {
    console.log("RAWDAH_TG chat-not-allowed", chatId);
    return Response.json({ ok: true });
  }

  // Reading a poster can take over a minute. Answer Telegram now, or it sends
  // the same post again and the class is added twice.
  waitUntil(handlePost(msg, chatId).catch(async (e) => {
    console.log("RAWDAH_TG error", e.message);
    await reply(chatId, "تعذّر تحليل المنشور، حاولي مرة أخرى.");
  }));
  return Response.json({ ok: true });
}

async function handlePost(msg, chatId) {
  // Build the content for Claude (photo caption or plain text).
  const caption = (msg.caption || msg.text || "").trim();
  const promptText = PROMPT + TIME_RULE + NAME_RULE +
    `\n\nتاريخ اليوم: ${todayKwIso()} (توقيت الكويت). احسبي كل التواريخ بناءً عليه.`;
  let content = null;
  let img = null;
  // A poster sent as a file keeps its full size; Telegram shrinks a photo to 1280px.
  const file = msg.document && /^image\/(jpeg|png|webp)$/.test(msg.document.mime_type || "") ? msg.document : null;
  if (file && file.file_size > 3.7e6) {
    await reply(chatId, "الصورة كبيرة، أرسليها كصورة عادية بدل ملف.");
    return;
  }
  if (file || (msg.photo && msg.photo.length)) {
    img = await downloadPhoto(file ? file.file_id : msg.photo[msg.photo.length - 1].file_id);
    console.log("RAWDAH_TG photo-download", !!img);
    if (img) {
      content = [{ type: "image", source: { type: "base64", media_type: img.mediaType, data: img.data } },
        { type: "text", text: promptText + (caption ? `\n\nالتعليق المرفق: ${caption}` : "") }];
    }
  } else if (caption) {
    content = [{ type: "text", text: promptText + `\n\nالنص التالي من منشور تلغرام:\n${caption}` }];
  }
  if (!content) { console.log("RAWDAH_TG no-content"); return; }

  const result = await callClaude(content);
  console.log("RAWDAH_TG analyze", JSON.stringify(result).slice(0, 400));
  if (result.error) {
    await reply(chatId, result.error === "ليس بوستر درس" ? "لم أتعرّف على درس في هذا المنشور." : "تعذّر تحليل المنشور، حاولي مرة أخرى.");
    return;
  }
  // A poster's QR code often holds the Zoom link the text doesn't spell out —
  // decode it from the image and fill any lesson that's missing its join link.
  if (img && Array.isArray(result.lessons)) {
    const qr = await decodeQrUrl(Buffer.from(img.data, "base64"));
    if (qr) { console.log("RAWDAH_TG qr", qr); result.lessons.forEach((l) => applyQrToLesson(l, qr)); }
  }
  const client = createClient(SUPA_URL, SERVICE, { auth: { persistSession: false } });
  const times = checkLessonTimes(result.lessons);
  const names = namesToCheck(result.lessons);
  const { inserted, updated, dup, noDay, noTitle, recurring } = await insertLessons(client, result.lessons);
  console.log("RAWDAH_TG insert", inserted, updated, dup, noDay, noTitle, recurring);
  const parts = [];
  if (inserted) parts.push(`✅ أُضيف ${inserted} درس${recurring ? ` (منها ${recurring} أسبوعي يتكرّر كل أسبوع)` : ""}`);
  if (updated) parts.push(`🔗 أُكمل ${updated} درس`);
  if (dup) parts.push(`↩️ ${dup} موجود مسبقاً (يظهر في قائمة يومه)`);
  if (noDay) parts.push(`⚠️ ${noDay} بلا يوم محدّد في الملصق — اذكري اليوم أو أضيفيه من اللوحة`);
  if (times.fixed) parts.push(`🕙 صُحّح وقت ${times.fixed} درس إلى العاشرة صباحًا، راجعيه مع الملصق`);
  if (times.unsure) parts.push(`⚠️ ${times.unsure} درس وقته غير واضح، بقي مسودة حتى تكتبي الوقت`);
  if (names.length) parts.push(`⚠️ راجعي الاسم مع الملصق: ${names.join("، ")}`);
  if (noTitle) parts.push(`⚠️ ${noTitle} بلا عنوان واضح`);
  await reply(chatId, parts.join("\n") || "لم يُضف شيء جديد.");
}
