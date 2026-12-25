"""Build public/mushaf/en-hilali-khan-<version>.json from the QuranEnc XML.

usage: build_quran_en.py english_hilali_khan.xml hafsData_v18.json
The XML: https://quranenc.com/en/home/d/xml/english_hilali_khan
hafsData_v18 (King Fahd Complex) only says which ayah is on which mushaf page.
Output: a list of 604 pages, each a list of [surah, ayah, translation, footnotes].
The publisher's terms forbid any change to the text, so it is copied as is.
"""
import json, re, sys
import xml.etree.ElementTree as ET

xml, hafs = sys.argv[1:]
root = ET.parse(xml).getroot()
version = re.search(r"\(v([\d.]+)-xml", root.findtext("meta/updated_at"))[1]
text = {
    (int(s.get("number")), int(a.get("number"))): (a.findtext("translation"), a.findtext("footnotes") or "")
    for s in root.iter("sura") for a in s.iter("aya")
}
pages = [[] for _ in range(604)]
for h in json.load(open(hafs, encoding="utf8")):
    key = (h["sora"], h["aya_no"])
    pages[h["page"] - 1].append([*key, *text.pop(key)])
assert not text and all(pages) and sum(map(len, pages)) == 6236
out = f"public/mushaf/en-hilali-khan-{version}.json"
with open(out, "w", encoding="utf8") as f:
    json.dump(pages, f, ensure_ascii=False, separators=(",", ":"))
print(out)
