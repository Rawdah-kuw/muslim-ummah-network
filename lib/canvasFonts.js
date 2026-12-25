// next/font renames the font families, so a canvas that asks for "Amiri" gets
// whatever the device has instead. Read the real names from the CSS variables
// and load the weights before anything is measured or drawn.
export async function loadCanvasFonts() {
  const css = getComputedStyle(document.body);
  const fam = (v, fallback) => {
    const name = css.getPropertyValue(v).trim();
    return name ? `${name}, ${fallback}` : fallback;
  };
  const fonts = {
    amiri: fam("--font-amiri", "serif"),
    tajawal: fam("--font-tajawal", "sans-serif"),
    inter: fam("--font-inter", "sans-serif"),
  };
  if (document.fonts) {
    const sample = "ورد Aa 1";
    await Promise.all([
      document.fonts.load(`700 40px ${fonts.amiri}`, sample),
      ...[400, 500, 700].map((w) => document.fonts.load(`${w} 40px ${fonts.tajawal}`, sample)),
      document.fonts.load(`500 40px ${fonts.inter}`, sample),
    ]).catch(() => {});
    await document.fonts.ready;
  }
  return fonts;
}
