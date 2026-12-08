"""Fetch CC BY 4.0 OpenStax sections from Pressbooks copies and save them as Sharp library passages.

Only copies whose Pressbooks metadata says CC BY 4.0 are used. Figures, equations,
tables, examples and exercises are removed, so each passage is marked as adapted.
Run: python3 scripts/fetch_openstax.py   (writes library/os-*.json and rebuilds library/index.json)
"""
import glob, json, re, sys, urllib.request
from bs4 import BeautifulSoup

BOOKS = {
  "up1": {"base": "https://pressbooks.online.ucf.edu/osuniversityphysics", "name": "University Physics Volume 1", "year": 2016,
          "orig": "https://openstax.org/details/books/university-physics-volume-1"},
  "up2": {"base": "https://pressbooks.online.ucf.edu/osuniversityphysics2", "name": "University Physics Volume 2", "year": 2016,
          "orig": "http://cnx.org/contents/7a0f9770-1c44-4acd-9920-1cd9a99f2a1e@16.7"},
  "che": {"base": "https://pressbooks.openedmb.ca/chemistry2e2019", "name": "Chemistry 2e", "year": 2019,
          "orig": "https://openstax.org/details/books/chemistry-2e"},
  "bio": {"base": "https://bccampusbiology.pressbooks.tru.ca", "name": "Biology 2e", "year": 2018,
          "orig": "http://cnx.org/contents/8d50a0af-948b-4204-a71d-4826cba765b8@14.24"},
}
# (book, pressbooks chapter id, related Sharp chapter id)
PICKS = [
  ("up1", 87, "phy-11-01"), ("up1", 122, "phy-11-04"), ("up1", 125, "phy-11-04"), ("up1", 132, "phy-11-04"),
  ("up1", 192, "phy-11-07"), ("up1", 201, "phy-11-09"), ("up1", 204, "phy-11-09"), ("up1", 232, "phy-11-14"),
  ("up2", 1118, "phy-11-10"), ("up2", 1197, "phy-11-11"), ("up2", 1227, "phy-12-01"), ("up2", 1234, "phy-12-01"),
  ("up2", 1512, "phy-12-03"), ("up2", 1604, "phy-12-04"), ("up2", 1737, "phy-12-06"), ("up2", 1906, "phy-12-08"),
  ("che", 83, "che-11-02"), ("che", 89, "che-11-02"), ("che", 121, "che-11-03"), ("che", 299, "che-11-03"),
  ("che", 305, "che-11-04"), ("che", 311, "che-11-04"), ("che", 621, "che-11-04"), ("che", 808, "che-11-06"),
  ("che", 822, "che-11-06"), ("che", 743, "che-12-01"), ("che", 939, "che-12-02"), ("che", 943, "che-12-02"),
  ("che", 794, "che-12-03"),
  ("bio", 1187, "bio-11-08"), ("bio", 1199, "bio-11-08"), ("bio", 1150, "bio-11-09"), ("bio", 1171, "bio-11-09"),
  ("bio", 1176, "bio-11-09"), ("bio", 1363, "bio-11-10"), ("bio", 1382, "bio-11-10"), ("bio", 1312, "bio-11-11"),
  ("bio", 1284, "bio-11-12"), ("bio", 1287, "bio-11-12"), ("bio", 1291, "bio-11-12"), ("bio", 2117, "bio-11-18"),
  ("bio", 1411, "bio-12-04"), ("bio", 1418, "bio-12-04"), ("bio", 1443, "bio-12-05"), ("bio", 1466, "bio-12-05"),
  ("bio", 1540, "bio-12-06"), ("bio", 1518, "bio-12-09"),
]
MAX_WORDS = 2500
DROP = ["figure", ".bc-figure", ".wp-caption", "table", "math", "script", "style", ".textbox", ".interactive",
        ".summary", ".multiple-choice", ".critical-thinking", ".free-response", ".review-questions", ".exercises",
        ".problems", ".conceptual-questions", ".key-equations", ".glossary", "img", "sup", "sub", ".footnote"]

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "sharp-library-builder"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))

def clean(html):
    soup = BeautifulSoup(html, "html.parser")
    for sel in DROP:
        for el in soup.select(sel):
            el.decompose()
    out = []
    for el in soup.find_all(["h2", "h3", "h4", "p", "li"]):
        if el.find_parent(["li"]) and el.name != "li":
            continue
        if el.name == "li" and el.find_parent("ol") is None and el.find_parent("ul") is None:
            continue
        t = el.get_text(" ", strip=True)
        t = re.sub(r"\s+", " ", t)
        t = re.sub(r"\((?:see |as shown in |as in )?(?:Figure|Table|Example|Equation)[^)]*\)", "", t)
        t = re.sub(r"\s+([,.;:])", r"\1", t).strip()
        if len(t.split()) < 4 and el.name not in ("h2", "h3", "h4"):
            continue
        # Lines left broken by removed maths read badly in a word-by-word reader.
        if re.search(r"[=<>^\\]|\b[a-z]\s*/\s*[a-z]\b", t):
            continue
        if el.name in ("h2", "h3", "h4"):
            if t.lower().startswith(("learning objectives", "check your understanding", "example", "strategy", "solution", "significance", "link to learning", "interactive")):
                continue
            t = t.rstrip(".") + "."
        out.append(t)
    words, keep = 0, []
    for t in out:
        n = len(t.split())
        if words + n > MAX_WORDS and words > 400:
            break
        keep.append(t); words += n
    text = " ".join(keep).replace("—", ", ").replace("–", " to ")
    return re.sub(r"\s+", " ", text).strip()

def main():
    lic_ok = {}
    for key, b in BOOKS.items():
        m = get(b["base"] + "/wp-json/pressbooks/v2/metadata")
        lic_ok[key] = (m.get("license") or {}).get("url", "").rstrip("/").endswith("licenses/by/4.0")
        print(key, b["name"], "CC BY 4.0" if lic_ok[key] else "NOT CC BY", file=sys.stderr)
    sharp = {}
    for f in glob.glob("library/*.json"):
        if f.endswith("index.json") or "/os-" in f:
            continue
        d = json.load(open(f)); sharp[d["id"]] = d
    for f in glob.glob("library/os-*.json"):
        import os; os.remove(f)
    made = 0
    for book, cid, rel in PICKS:
        b = BOOKS[book]
        if not lic_ok[book] or rel not in sharp:
            print("skip", book, cid, rel, file=sys.stderr); continue
        c = get(f"{b['base']}/wp-json/pressbooks/v2/chapters/{cid}")
        lic = ((c.get("metadata") or {}).get("license") or {}).get("url", "")
        if not lic.rstrip("/").endswith("licenses/by/4.0"):
            print("skip licence", book, cid, lic, file=sys.stderr); continue
        title = BeautifulSoup(c["title"]["rendered"], "html.parser").get_text().strip()
        title = re.sub(r"^\d+(\.\d+)*\s+", "", title).replace("’", "'")
        x = clean(c["content"]["rendered"])
        if len(x.split()) < 250:
            print("skip short", book, cid, title, len(x.split()), file=sys.stderr); continue
        r = sharp[rel]
        oid = f"os-{book}-{cid}"
        a = (f"From {b['name']} by OpenStax, Rice University ({b['year']}), licensed CC BY 4.0 "
             f"(creativecommons.org/licenses/by/4.0). Download for free at {b['orig']}. "
             f"Adapted by Sharp: figures, equations, tables and exercises removed. Section page: {c['link']}")
        json.dump({"id": oid, "s": r["s"], "c": r["c"], "n": r["n"], "t": title, "x": x, "src": "OpenStax", "rel": rel, "a": a},
                  open(f"library/{oid}.json", "w"), ensure_ascii=False)
        made += 1
        print("ok", oid, title, len(x.split()), file=sys.stderr)
    order = {"Physics": 0, "Chemistry": 1, "Biology": 2, "Maths": 3}
    ch = []
    for f in sorted(glob.glob("library/*.json")):
        if f.endswith("index.json"):
            continue
        d = json.load(open(f))
        e = {"id": d["id"], "s": d["s"], "c": d["c"], "n": d["n"], "t": d["t"], "w": len(d["x"].split())}
        if d.get("src") == "OpenStax":
            e["k"] = "os"
        ch.append(e)
    ch.sort(key=lambda e: (order[e["s"]], e["c"], e.get("k", ""), e["n"], e["id"]))
    json.dump({"chapters": ch}, open("library/index.json", "w"), separators=(",", ":"), ensure_ascii=False)
    print("made", made, "of", len(PICKS), file=sys.stderr)

if __name__ == "__main__":
    main()
