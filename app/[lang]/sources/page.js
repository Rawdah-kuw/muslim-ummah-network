import Link from "next/link";
import { STR, LANGS } from "@/lib/i18n";
import { APPROVED_SITES, BOOKS, CONTACT_EMAIL, bookSlug } from "@/lib/data";
import { rightsOf } from "@/lib/bookRights";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export const dynamicParams = false;

const pick = (params) => (LANGS.includes(params.lang) ? params.lang : "ar");

export function generateMetadata({ params }) {
  const lang = pick(params);
  const title = STR[lang].sourcesNav;
  const description = T[lang].intro;
  return { title, description, openGraph: { title, description, type: "website" } };
}

const MUSHAF_URL = "https://qurancomplex.gov.sa/mushaf-printing";
const QURANENC_URL = "https://quranenc.com/en/browse/english_hilali_khan";

// State only what has actually been done. Change a date or a status here when a
// new review is finished, not before.
const T = {
  ar: {
    intro: "من أين نأخذ المحتوى، وكيف نتحقق منه، وكيف تبلغنا عن خطأ.",
    sections: [
      { h: "القرآن الكريم", items: [
        <>المصحف المعروض هو مصحف المدينة النبوية، طبعة 1441هـ، برواية حفص عن عاصم، من النسخة الرقمية التي أصدرها <a href={MUSHAF_URL}>مجمع الملك فهد لطباعة المصحف الشريف</a>. الموقع غير تابع للمجمع.</>,
        "تُعرض كل صفحة كاملة كما أصدرها المجمع، دون إعادة كتابة نصّها.",
        "آيات ورد اليوم بنص مصحف المدينة الرقمي وخطه (حفص، الإصدار 3.0) من المجمع، دون تعديل في الخط.",
        "تحققنا آليًا من مطابقة الملف لبصمته المنشورة في موقع المجمع، ومن وجود الصفحات الـ604 وترتيبها، ومن عدد علامات الآيات (6236).",
      ] },
      { h: "ترجمة معاني القرآن", items: [
        <>الترجمة الإنجليزية في صفحة القرآن لتقي الدين الهلالي ومحمد محسن خان، من <a href={QURANENC_URL}>موسوعة QuranEnc</a>، الإصدار 1.1.3، دون تعديل في نصّها أو حواشيها.</>,
        "ترجمة الآيات في الأذكار وورد اليوم هي Saheeh International.",
        "الترجمة بيان لمعاني القرآن بحسب فهم المترجم، وليست بديلًا عن النص العربي.",
      ] },
      { h: "الأحاديث والأذكار", items: [
        "أذكار الصباح والمساء وبعد الصلاة والنوم من «حصن المسلم»، مع إضافات قليلة من كتب السنة، ويظهر المصدر تحت كل ذكر.",
        "يظهر مصدر الحديث تحته، مثل البخاري ومسلم وأبي داود والترمذي. ونذكر درجة الحديث حيث وثّقناها.",
        <>أحاديث ورد اليوم المضافة في ديسمبر 2026 وترجمتها الإنجليزية من <a href="https://hadeethenc.com">موسوعة HadeethEnc</a> (العربية 1.9.0 والإنجليزية 1.25.0). نعرض نص الحديث نفسه دون مقدمة الراوي.</>,
        "بعض الأحاديث خارج الصحيحين لا تظهر درجتها بعد، ونعمل على استكمالها.",
      ] },
      { h: "الكتب والدروس", items: [
        "نضيف الكتب والقنوات بعد اختيارها يدويًا، ونذكر المؤلف أو القناة. إدراج كتاب أو قناة لا يعني موافقتنا على كل ما فيها.",
        "حقوق كل كتاب لصاحبه وناشره. تجد ما وثّقناه عن كل كتاب في القائمة أسفل الصفحة.",
        "دروس «روضة» إعلانات ينشرها منظموها، فتأكد من الموعد والمكان مع الجهة المنظمة.",
      ] },
      { h: "الذكاء الاصطناعي", items: [
        "يُستعمل في «اسأل المكتبة» لصياغة إجابة من مقاطع كتب المكتبة، مع عرض الكتاب والصفحة. وعند السؤال عن كتاب يختار من قائمة كتب المكتبة.",
        "إجابته آلية وقد تخطئ، ولم يراجعها أحد قبل ظهورها. ليست فتوى، فارجع إلى الصفحة المذكورة وإلى أهل العلم.",
        "لا نستعمله لكتابة نص القرآن أو الأحاديث أو الأذكار أو ترجمتها.",
        "قد يُستعمل لقراءة إعلانات الدروس وإدخال بياناتها في «روضة».",
      ] },
    ],
    sitesH: "المواقع المشمولة في البحث الموثوق",
    logH: "سجل المراجعة",
    log: [
      ["25 ديسمبر 2026", "المصحف: تحقق آلي من الملف والصفحات وعدد الآيات. قراءة المراجعين المتقنين لم تكتمل بعد."],
      ["25 ديسمبر 2026", "ترجمة الهلالي وخان: مطابقة النص المعروض لملف المصدر في كل الآيات. المراجعة البشرية لم تكتمل بعد."],
      ["25 ديسمبر 2026", "ورد اليوم: إضافة 180 نصًا (90 آية و90 حديثًا) ومطابقتها آليًا لملفات المصدر. المراجعة البشرية لم تكتمل بعد."],
      ["25 ديسمبر 2026", "الكتب: قراءة ما هو مطبوع عن حقوق النشر في النسخ المعروضة."],
    ],
    reportH: "وجدت خطأ؟",
    report: "أرسل لنا اسم الصفحة أو رقمها وصورة من الموضع. نقارنه بالمصدر، ونصححه إن ثبت، ونسجل التصحيح هنا.",
    booksH: "حقوق نشر الكتب",
  },
  en: {
    intro: "Where our content comes from, how we check it, and how to report a mistake.",
    sections: [
      { h: "The Quran", items: [
        <>The mushaf shown here is the Madinah Mushaf, 1441 AH edition, Hafs from Asim, from the digital edition issued by the <a href={MUSHAF_URL}>King Fahd Glorious Qur&apos;an Printing Complex</a>. This site is not affiliated with the Complex.</>,
        "Every page is shown whole, as the Complex issued it. Its text has not been retyped.",
        "Verses in Today's Reminder use the Complex's digital mushaf text and font (Hafs, version 3.0). The font is unmodified.",
        "Automated checks confirmed that the file matches the fingerprint published by the Complex, that all 604 pages are present and in order, and that the ayah markers total 6,236.",
      ] },
      { h: "Translation of the meanings", items: [
        <>The English translation on the Quran page is by al-Hilali and Khan, from <a href={QURANENC_URL}>QuranEnc</a>, version 1.1.3. Its text and footnotes are unchanged.</>,
        "Verses in the adhkar and Today's Reminder use Saheeh International.",
        "A translation conveys the meanings as the translator understood them. It does not replace the Arabic text.",
      ] },
      { h: "Hadith and adhkar", items: [
        "The morning, evening, after-prayer and sleep adhkar come from Hisn al-Muslim, with a few additions from the hadith collections, and each one shows its source.",
        "Each hadith shows its source, such as al-Bukhari, Muslim, Abu Dawud or at-Tirmidhi. We show its grade where we have documented it.",
        <>The hadith added to Today's Reminder in December 2026, and their English translation, come from <a href="https://hadeethenc.com">HadeethEnc</a> (Arabic 1.9.0, English 1.25.0). We show the saying itself without the narrator's introduction.</>,
        "Some hadith from outside al-Bukhari and Muslim do not show a grade yet. We are working on adding them.",
      ] },
      { h: "Books and lessons", items: [
        "Books and channels are chosen by hand, and we name the author or channel. Listing one does not mean we endorse everything in it.",
        "Each book belongs to its author and publisher. The list at the bottom of this page shows what we have documented for each one.",
        "Rawdah lessons are announcements by their organizers, so confirm the time and place with them.",
      ] },
      { h: "Artificial intelligence", items: [
        "“Ask the Library” uses AI to write an answer from passages in the library's books, and shows the book and page. If you ask for a book, it chooses from the library's own list.",
        "Its answers are automatic, can be wrong, and are not reviewed before you see them. They are not fatwas, so check the cited page and ask people of knowledge.",
        "We do not use it to write or translate the text of the Quran, hadith or adhkar.",
        "It may be used to read lesson posters and fill in their details in Rawdah.",
      ] },
    ],
    sitesH: "Sites covered by the trusted search",
    logH: "Review log",
    log: [
      ["25 December 2026", "Mushaf: automated check of the file, pages and ayah count. Reading by qualified reviewers is not finished yet."],
      ["25 December 2026", "Al-Hilali and Khan translation: the text shown matches the source file for every ayah. Human review is not finished yet."],
      ["25 December 2026", "Today's Reminder: added 180 texts (90 ayat and 90 hadith), checked automatically against the source files. Human review is not finished yet."],
      ["25 December 2026", "Books: we read the rights notices printed in the copies shown here."],
    ],
    reportH: "Found a mistake?",
    report: "Send us the page name or number and a screenshot of the place. We compare it with the source, correct it if it is confirmed, and record the correction here.",
    booksH: "Book rights",
  },
};

export default function SourcesPage({ params }) {
  const lang = pick(params);
  const t = STR[lang];
  const p = T[lang];
  const h2 = "text-xl font-bold text-pine-800 mb-3";
  return (
    <>
      <Header t={t} lang={lang} />
      <main className="max-w-3xl mx-auto px-6 py-16 md:py-20 text-slate-600 leading-relaxed">
        <h1 className="text-3xl md:text-4xl font-bold text-pine-800 mb-3">{t.sourcesNav}</h1>
        <p className="text-lg mb-10">{p.intro}</p>

        <div className="space-y-10">
          {p.sections.map((s) => (
            <section key={s.h}>
              <h2 className={h2}>{s.h}</h2>
              <ul className="list-disc ps-5 space-y-2 [&_a]:text-sage-600 [&_a]:underline">
                {s.items.map((it, i) => <li key={i}>{it}</li>)}
              </ul>
            </section>
          ))}

          <section>
            <h2 className={h2}>{p.sitesH}</h2>
            <p dir="ltr" className={lang === "ar" ? "text-right" : ""}>{APPROVED_SITES.join(" · ")}</p>
          </section>

          <section>
            <h2 className={h2}>{p.logH}</h2>
            <dl className="space-y-3">
              {p.log.map(([d, x], i) => (
                <div key={i} className="border-s-2 border-sage-300 ps-4">
                  <dt className="text-sm font-medium text-sage-600">{d}</dt>
                  <dd>{x}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-sage-300 bg-sage-100 p-5">
            <h2 className={h2}>{p.reportH}</h2>
            <p>{p.report}</p>
            <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className="inline-block mt-2 font-medium text-sage-600 underline">{CONTACT_EMAIL}</a>
          </section>

          <section>
            <h2 className={h2}>{p.booksH}</h2>
            <ul className="divide-y divide-pearl-200">
              {BOOKS.map((b) => (
                <li key={b.id} className="py-3">
                  <Link href={`/${lang}/library/${bookSlug(b)}`} className="font-medium text-sage-600 hover:underline">{b.title[lang]}</Link>
                  <p className="text-sm">{rightsOf(b)[lang]}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
      <Footer t={t} lang={lang} />
    </>
  );
}
