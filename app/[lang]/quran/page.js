import { STR, LANGS } from "@/lib/i18n";
import Header from "@/components/Header";
import Quran from "@/components/Quran";
import Footer from "@/components/Footer";

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export const dynamicParams = false;

export function generateMetadata({ params }) {
  const lang = LANGS.includes(params.lang) ? params.lang : "ar";
  const title = lang === "ar" ? "القرآن الكريم" : "The Noble Quran";
  const description = lang === "ar"
    ? "المصحف الشريف كاملًا بصفحات مصحف المدينة النبوية، برواية حفص عن عاصم."
    : "The complete Quran in the page layout of the Madinah Mushaf, narration of Hafs from Asim.";
  return { title, description, openGraph: { title, description, type: "website" } };
}

export default function Page({ params }) {
  const lang = LANGS.includes(params.lang) ? params.lang : "ar";
  const t = STR[lang];
  return (
    <>
      <Header t={t} lang={lang} />
      <Quran t={t} lang={lang} />
      <Footer t={t} lang={lang} />
    </>
  );
}
