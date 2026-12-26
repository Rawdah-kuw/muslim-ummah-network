import corpus from "@/lib/corpus.json";
import { BOOKS, bookSlug } from "@/lib/data";
import { BOOK_RIGHTS } from "@/lib/bookRights";

export const runtime = "nodejs";
export const maxDuration = 30;

// --- Basic in-memory rate limit (per IP, per serverless instance) ---
// Blunt but effective at curbing abuse and runaway cost on the Gemini key.
const RL_WINDOW_MS = 60_000; // 1 minute
const RL_MAX = 15; // max requests per IP per window
const hits = new Map(); // ip -> number[] (timestamps)

function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < RL_WINDOW_MS);
  if (arr.length >= RL_MAX) {
    hits.set(ip, arr);
    return true;
  }
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear(); // guard against unbounded growth
  return false;
}

function clientIp(req) {
  const xff = req.headers.get("x-forwarded-for") || "";
  return xff.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

function titleOf(slug, lang) {
  const b = BOOKS.find((x) => [x.fileAr, x.fileEn].some((f) => f && f.endsWith(`/${slug}.pdf`)));
  return b ? b.title[lang] : slug;
}

// --- Passage search -------------------------------------------------------
// Words that appear everywhere say nothing about the topic; ignoring them (and
// weighting rare words higher) keeps unrelated pages out of the sources.
const STOP = new Set((
  "the and for are was were with that this from what which who whom whose how why when where does did can could should would will has have had not but you your they them their his her its our about into than then there here been being also any all some more most best good new tell give explain meaning mean means say says said " +
  "ما ماذا من هل كيف متى اين لماذا على الى عن في هو هي هذا هذه ذلك التي الذي كان ان او ثم مع كل بين عند قال لا لم لن قد بعد قبل حكم معنى افضل"
).split(" "));

function normalize(s) {
  return s.normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const NORMALIZED_STOP = new Set([...STOP].map(normalize));

let index = null; // passages, normalized once per server instance
const passagesIndex = () => (index ||= corpus.map((c) => ({ c, t: ` ${normalize(c.text)} ` })));

// Books whose own text allows sharing. The iPhone app shows only these, and asks
// the search to stay within them (body.openOnly).
const OPEN_BOOKS = BOOKS.filter((b) => BOOK_RIGHTS[b.id]?.open);
const OPEN_FILES = new Set(OPEN_BOOKS.flatMap((b) => [b.fileAr, b.fileEn]).filter(Boolean).map((f) => f.split("/").pop().replace(/\.pdf$/i, "")));

const isArabicBook = (book) => !book.endsWith("-en");

function findPassages(q, openOnly, limit = 8) {
  const words = [...new Set(normalize(q).split(" "))]
    .filter((w) => w.length > 2 && !NORMALIZED_STOP.has(w))
    // Arabic words carry prefixes (ال، وال، بال…), so match them inside words;
    // English words must match from the start of a word.
    .map((w) => (/[\u0600-\u06FF]/.test(w) ? w.replace(/^ال(?=.{3})/, "") : ` ${w}`));
  const all = passagesIndex();
  const weighted = words.map((w) => {
    const df = all.reduce((n, x) => n + (x.t.includes(w) ? 1 : 0), 0);
    return { w, idf: df ? Math.log(1 + all.length / df) : 0 };
  }).filter((x) => x.idf > 0);
  // Between pages that match alike, prefer books in the language of the question,
  // then the page that uses its words most.
  const arabic = /[\u0600-\u06FF]/.test(q);
  const score = (x) => {
    let n = 0;
    for (const k of weighted) {
      const times = x.t.split(k.w).length - 1;
      if (times) n += k.idf * (1 + 0.15 * Math.min(times - 1, 4));
    }
    return isArabicBook(x.c.book) === arabic ? n * 1.4 : n;
  };
  return all
    .filter((x) => !openOnly || OPEN_FILES.has(x.c.book))
    .map((x) => ({ c: x.c, s: score(x) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit);
}

// "Which book should I read?" is answered from the library's own book list, not
// from inside the books, where no page can answer it.
function asksForABook(q) {
  const en = q.toLowerCase().replace(/books? of (allah|god)/g, "");
  return /\b(best|good|suitable|recommend\w*|suggest\w*)\b.{0,40}\bbooks?\b|\b(which|what) books?\b|\bbooks?\b.{0,20}\b(for (a |the )?(new|beginner)|to (start|begin) with)/.test(en)
    || /(افضل|انسب|اي|رشح|اقترح|انصح|تنصح|ابدا)\S*\s(\S+\s){0,3}(كتاب|كتب)|(كتاب|كتب)\s(\S+\s){0,2}(للمبتدي|للمسلم الجديد|مناسب)/.test(normalize(q).replace(/ئ/g, "ي"));
}

// --- Gemini ---------------------------------------------------------------
// The answer only restates the passages, so the light model comes first: it
// replies in about two seconds and has a larger quota. The bigger one was too
// slow here (over 16 s) and often over quota, so it is the backup.
const MODEL = "gemini-3.5-flash-lite";
const BACKUP_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

// Returns { text, why }: `why` is a short code when there is no text. The log holds
// status codes only: never the question or the key.
async function askGemini(prompt, model, ms, generationConfig) {
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], ...(generationConfig && { generationConfig }) }),
      signal: AbortSignal.timeout(ms),
    });
    const data = await r.json().catch(() => null);
    const cand = data?.candidates?.[0];
    // The text is not always in the first part (thinking models add their own).
    const text = (cand?.content?.parts || []).filter((p) => !p.thought && p.text).map((p) => p.text).join("").trim();
    if (!text) {
      console.error("[ask] no answer", {
        model, http: r.status, error: data?.error?.status,
        finish: cand?.finishReason, blocked: data?.promptFeedback?.blockReason,
      });
    }
    return { text, why: text ? "" : `http-${r.status}` };
  } catch (e) {
    console.error("[ask] request failed", { model, error: e?.name });
    return { text: "", why: e?.name === "TimeoutError" ? "timeout" : "network" };
  }
}

export async function POST(req) {
  if (rateLimited(clientIp(req))) {
    return Response.json({ error: "rate-limited" }, { status: 429 });
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }
  if (typeof body.q !== "string") {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }
  const q = body.q.trim().slice(0, 300);
  const lang = body.lang === "en" ? "en" : "ar";
  if (!q) return Response.json({ error: "empty" }, { status: 400 });
  if (!process.env.GEMINI_KEY) return Response.json({ error: "no-key" }, { status: 500 });

  const bookQuestion = asksForABook(q);
  const openOnly = body.openOnly === true;
  const books = openOnly ? OPEN_BOOKS : BOOKS;
  const top = bookQuestion ? [] : findPassages(q, openOnly);
  if (!bookQuestion && !top.length) return Response.json({ answer: "", sources: [], notFound: true });

  let instruction, material;
  if (bookQuestion) {
    instruction = lang === "ar"
      ? "السائل يبحث عن كتاب. رشّح من قائمة كتب المكتبة التالية فقط ما يناسب سؤاله (ثلاثة كتب كحدّ أقصى)، واذكر عنوان كل كتاب كما هو مكتوب وسبب مناسبته اعتمادًا على وصفه فقط. لا تذكر كتابًا من خارج القائمة، ولا تقل إن كتابًا هو «الأفضل». إن لم يناسبه شيء فقل ذلك بوضوح."
      : "The user is looking for a book. Suggest only from the following list of the library's books (three at most). Give each title exactly as written and say why it suits the question, based only on its description. Do not mention any book outside the list and do not call any book \"the best\". If none suits, say so clearly.";
    material = books.map((b) => `- ${b.title[lang]} | ${b.author[lang]} | ${b.desc[lang]}`).join("\n");
  } else {
    instruction = lang === "ar"
      ? "أجب فقط من المقاطع التالية المأخوذة من كتب إسلامية معتمدة. إن لم تجد الجواب فيها فقل بوضوح: «لم أجد إجابة في الكتب المعتمدة، راجع أهل العلم». اذكر اسم الكتاب والصفحة لكل معلومة. لا تخترع ولا تُفتِ من عندك."
      : "Answer ONLY from the following passages taken from approved Islamic books. If the answer is not in them, say clearly: \"I could not find an answer in the approved books; please consult scholars.\" Cite the book name and page for each point. Do not invent or issue your own ruling.";
    material = top.map((x, i) => `[${i + 1}] (${titleOf(x.c.book, lang)} — ${lang === "ar" ? "ص" : "p."} ${x.c.page})\n${x.c.text}`).join("\n\n");
  }
  instruction += lang === "ar"
    ? " وإذا ذكرت آية أو حديثًا فانقله كما ورد في المقطع حرفيًّا بتشكيله وأقواسه، ولا تكتبه من حفظك."
    : " When you quote a verse or a hadith, copy it exactly as it appears in the passage, never from memory.";
  const prompt = `${instruction}\n\n${bookQuestion ? (lang === "ar" ? "كتب المكتبة" : "Library books") : (lang === "ar" ? "المقاطع" : "Passages")}:\n${material}\n\n${lang === "ar" ? "السؤال" : "Question"}: ${q}`;

  // Both tries fit maxDuration.
  let reply = await askGemini(prompt, MODEL, 10_000);
  const firstWhy = reply.why;
  if (!reply.text) reply = await askGemini(prompt, BACKUP_MODEL, 17_000, { thinkingConfig: { thinkingLevel: "low" } });
  // The app and the site show plain text, so drop the Markdown marks here. (Asking
  // the model for plain text made it strip the vowel marks from verses too.)
  const answer = reply.text.replace(/\*\*|__/g, "").replace(/^(\s*)\* +/gm, "$1- ").replace(/\*(?=\S)([^*\n]+)\*/g, "$1");

  const sources = bookQuestion
    ? books.filter((b) => answer.includes(b.title[lang])).map((b) => ({ title: b.title[lang], page: null, slug: bookSlug(b) }))
    : top
        .filter((x, i) => top.findIndex((y) => y.c.book === x.c.book && y.c.page === x.c.page) === i)
        .map((x) => ({ title: titleOf(x.c.book, lang), page: x.c.page, slug: x.c.book }));

  // `unavailable` lets the page say so, instead of showing an empty answer box.
  return Response.json({ answer, sources, ...(answer ? {} : { unavailable: true, why: [firstWhy, reply.why] }) });
}
