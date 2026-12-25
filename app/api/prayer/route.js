// Today's prayer times + Hijri date from the free Aladhan API.
//  • With ?lat=&lng= → the user's own location. No method is named, so Aladhan
//    uses the one followed in that country (Kuwait's in Kuwait, and so on).
//  • Without coordinates → Kuwait City (method 9), the default/fallback.
//  • ?date=DD-MM-YYYY is the day at that place; it also keeps cached answers
//    from one day out of the next.

const ORDER = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

export const dynamic = "force-dynamic"; // depends on the lat/lng query

async function fetchAladhan(url) {
  const r = await fetch(url, { next: { revalidate: 3600 } });
  if (!r.ok) throw new Error("aladhan fetch failed");
  const j = await r.json();
  const data = j?.data;
  if (!data?.timings || !data?.date) throw new Error("bad aladhan payload");
  return data;
}

function buildOut(data, { byLocation, city }) {
  const timings = {};
  for (const k of ORDER) timings[k] = String(data.timings[k] ?? "").split(" ")[0];
  const hijri = data.date.hijri;
  const tz = data.meta?.timezone || "";
  return {
    timings,
    hijriAr: `${hijri.day} ${hijri.month.ar} ${hijri.year}هـ`,
    hijriEn: `${hijri.day} ${hijri.month.en} ${hijri.year} AH`,
    gregorian: String(data.date.gregorian?.date ?? ""),
    city: city || (tz ? tz.split("/").pop().replace(/_/g, " ") : ""),
    timezone: tz,
    byLocation: !!byLocation,
  };
}

export async function GET(request) {
  try {
    const sp = new URL(request.url).searchParams;
    const lat = sp.get("lat");
    const lng = sp.get("lng");
    const asked = sp.get("date") || "";
    const date = /^\d{2}-\d{2}-\d{4}$/.test(asked)
      ? asked
      : new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuwait", day: "2-digit", month: "2-digit", year: "numeric" })
          .format(new Date()).replace(/\//g, "-");
    let data, meta;
    if (lat && lng && Number.isFinite(+lat) && Number.isFinite(+lng)) {
      data = await fetchAladhan(
        `https://api.aladhan.com/v1/timings/${date}?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}`
      );
      meta = { byLocation: true };
    } else {
      data = await fetchAladhan(
        `https://api.aladhan.com/v1/timingsByCity/${date}?city=Kuwait%20City&country=Kuwait&method=9`
      );
      meta = { byLocation: false, city: "Kuwait City" };
    }
    return Response.json(buildOut(data, meta), {
      headers: { "Cache-Control": "public, s-maxage=3600" },
    });
  } catch {
    return Response.json({ error: "prayer_unavailable" }, { status: 502 });
  }
}
