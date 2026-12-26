// What each book itself says about copying and sharing it, keyed by book id.
// `quote` is copied from the book. Add an entry only for a printed notice or a
// permission; every other book falls back to DEFAULT_RIGHTS.
export const BOOK_RIGHTS = {
  9: { open: true, ar: "يجيز المؤلفان مشاركته ونسخه وطباعته مجانًا للأغراض التعليمية والدينية، مع ذكر اسميهما وعنوان الكتاب.", en: "Printed in the book: “may be shared, copied, printed, or used freely for educational and religious purposes. No permission is required.” Please name the authors and the book." },
  101: { open: true, ar: "من كتابات علي عبد العزيز الصدّيقي رحمه الله، وينشرها هذا الموقع صدقةً جارية عنه.", en: "Written by Ali Abdulaziz Alseddiqi (may Allah have mercy on him) and shared by this site as an ongoing charity for him." },
  103: { open: true, ar: "من كتابات علي عبد العزيز الصدّيقي رحمه الله، وينشرها هذا الموقع صدقةً جارية عنه.", en: "Written by Ali Abdulaziz Alseddiqi (may Allah have mercy on him) and shared by this site as an ongoing charity for him." },
  104: { open: true, ar: "من كتابات علي عبد العزيز الصدّيقي رحمه الله، وينشرها هذا الموقع صدقةً جارية عنه.", en: "Written by Ali Abdulaziz Alseddiqi (may Allah have mercy on him) and shared by this site as an ongoing charity for him." },
  33: { open: true, ar: "تسمح دار النشر Tarbiyyah Bookstore بنسخه وتوزيعه إلكترونيًا أو غيره للدعوة فقط، دون أي تغيير فيه.", en: "Printed in the book: “This is a free Publication from Tarbiyyah Bookstore Publishing & Distribution. Permission is given to reproduce and distribute electronically or otherwise for Da’wah purposes only.” No part may be changed without the publisher’s written approval." },
  102: { open: true, ar: "يجيز المؤلف مشاركته ونسخه وطباعته مجانًا للأغراض التعليمية والدينية، مع ذكر اسمه وعنوان الكتاب.", en: "Printed in the book: “may be shared, copied, printed, or used freely for educational and religious purposes. No permission is required.” Please name the author and the book." },
  105: { open: true, ar: "مكتوب في الكتاب: «يُسمح بالنشر والتداول دون تغيير».", en: "Printed in the book (in Arabic): publishing and sharing it is allowed, without changes." },
  12: { open: true, ar: "وقف لله تعالى: لا يُباع، ومن أراد توزيعه مجانًا فبلا أي تغيير في نصّه. الناشر: SalafiEventsUK.", en: "Printed in the book: “This publication is a waqf for Allāh and for the benefit of all Muslims; it is not to be sold and whoever wishes to print, copy or distribute copies for free must do so without any alterations to the original text.” Publisher: SalafiEventsUK." },
  13: { open: true, ar: "تسمح دار الإبانة (Al-Ibaanah) بتوزيعه إلكترونيًا وطباعته كما هو دون تغيير ولغير الربح.", en: "Al-Ibaanah Book Publishing allows this document to be distributed and printed “in its present form and with no alterations”, not for profit." },
  16: { open: true, ar: "مكتوب في الكتاب أنه بلا حقوق نشر، ويجوز طبعه ونسخه دون إذن الناشر.", en: "Printed in the book: “NO Copyrights”. It may be printed or reproduced without permission from the publisher." },
  21: { open: true, ar: "مكتوب في الكتاب أنه بلا حقوق نشر، ويجوز نشره وترجمته دون إذن مسبق. الناشر: Islamic Research Foundation.", en: "Printed in the book: “NO COPYRIGHT”. It may be reproduced or translated without prior permission. Publisher: Islamic Research Foundation." },
  27: { open: true, ar: "لا قيود من المؤلف والناشر على استعماله للدعوة والتعليم. الناشر: Sama-o-Basr Press.", en: "Printed in the book: “No restrictions from the author and publisher on any use of this product for dawah and educational purposes.” Publisher: Sama-o-Basr Press." },
  20: { ar: "الحقوق محفوظة لـ Salafi Publications. لإعادة النشر أو التوزيع يلزم إذن الناشر.", en: "© Salafi Publications, all rights reserved. Contact the publisher for permission before redistributing it." },
};
// Life With Allah: their written reply is still awaited. Three of the five print
// a free-distribution notice, which is quoted; 25 and 26 print none, so
// they are not `open` (hidden on iPhone) until the reply comes.
const LWA_FREE = { open: true, ar: "مكتوب في الكتاب أنه للتوزيع المجاني وليس للبيع. من إصدارات Life With Allah التابعة لـ Ummah Welfare Trust: lifewithallah.com", en: "Printed in the book: “FOR FREE DISTRIBUTION | NOT FOR SALE.” Published by Life With Allah, an initiative of Ummah Welfare Trust: lifewithallah.com" };
const LWA = { ar: "من إصدارات Life With Allah التابعة لـ Ummah Welfare Trust، وتوفّرها مجانًا: lifewithallah.com", en: "Published by Life With Allah, an initiative of Ummah Welfare Trust, and offered by them free of charge: lifewithallah.com" };
for (const id of [22, 23, 24]) BOOK_RIGHTS[id] = LWA_FREE;
for (const id of [25, 26]) BOOK_RIGHTS[id] = LWA;

const DEFAULT_RIGHTS = {
  ar: "الحقوق لصاحب الكتاب وناشره. لم نجد في هذه النسخة نصًّا يأذن بإعادة النشر، فارجع إلى الناشر قبل توزيعه.",
  en: "Rights belong to the author and publisher. We found no reuse notice in this copy, so check with the publisher before redistributing it.",
};
export const rightsOf = (b) => BOOK_RIGHTS[b.id] || DEFAULT_RIGHTS;
