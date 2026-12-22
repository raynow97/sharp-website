/* Opens TXT, PDF and EPUB files on the device. Nothing is uploaded.
   readFile() returns { title, sections: [{ t, x }] }: one section per chapter where the file has chapters. */
import { loadScript } from "./dom.js";

const VENDOR = new URL("../vendor/", import.meta.url).href;
const PAGES_PER_SECTION_WORDS = 2500;
const clean = (s) => s.replace(/\s+/g, " ").trim();
const countWords = (s) => (s ? s.split(" ").length : 0);

export const FILE_TYPES = ".txt,.pdf,.epub,text/plain,application/pdf,application/epub+zip";

/** An error whose message can be shown to the reader as it is. */
export class FileError extends Error {}

export async function readFile(file, onStatus = () => {}) {
  const name = file.name.replace(/\.[^.]+$/, "");
  let book;
  try {
    if (/\.epub$/i.test(file.name) || file.type === "application/epub+zip") {
      onStatus("Reading EPUB...");
      book = await readEpub(await file.arrayBuffer(), onStatus);
    } else if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
      onStatus("Reading PDF...");
      book = await readPdf(await file.arrayBuffer(), onStatus);
    } else if (/\.(txt|md)$/i.test(file.name) || file.type.startsWith("text/")) {
      book = { sections: [{ t: "", x: await file.text() }] };
    } else {
      throw new FileError("Sharp opens .pdf, .epub and .txt files. Save this one as a PDF, then open that.");
    }
  } catch (e) {
    if (e instanceof FileError) {
      throw e;
    }
    throw new FileError(
      e && e.name === "PasswordException"
        ? "This PDF has a password. Save a copy without it, then open that."
        : "Could not open that file. Try a .txt file or paste the text.",
    );
  }
  const sections = book.sections.map((s) => ({ t: clean(s.t), x: clean(s.x) })).filter((s) => s.x);
  if (!sections.length) {
    throw new FileError("No text found. Scanned PDFs have no text to read.");
  }
  return { title: clean(book.title || "") || name, sections: joinShortSections(sections) };
}

/** Covers and title pages have a few words only: fold them into the next section. */
export function joinShortSections(sections, min = 60) {
  const out = [];
  let held = "";
  for (const s of sections) {
    const x = held ? `${held} ${s.x}` : s.x;
    if (countWords(x) < min) {
      held = x;
      continue;
    }
    out.push({ t: s.t, x });
    held = "";
  }
  if (held) {
    if (out.length) {
      out[out.length - 1].x += ` ${held}`;
    } else {
      out.push({ t: sections[0].t, x: held });
    }
  }
  return out;
}

/* ---------- PDF ---------- */
let pdfReady = null;
function loadPdfJs() {
  pdfReady ||= loadScript(`${VENDOR}pdf.min.js`)
    .then(() => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${VENDOR}pdf.worker.min.js`;
      return window.pdfjsLib;
    })
    .catch((e) => {
      pdfReady = null;
      throw e;
    });
  return pdfReady;
}

async function readPdf(data, onStatus) {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    onStatus(`Reading PDF... page ${p} of ${doc.numPages}`);
    const { items } = await (await doc.getPage(p)).getTextContent();
    pages.push(items.map((it) => it.str + (it.hasEOL ? "\n" : "")).join(""));
  }
  const text = dropRunningLines(pages).map(joinHyphens);
  const starts = await outlineStarts(doc);
  return { sections: starts.length > 1 ? sectionsFromOutline(text, starts) : sectionsFromPages(text) };
}

/** A word broken across two lines ("accel-" / "eration") becomes one word again. */
export const joinHyphens = (page) => page.replace(/([a-z])-\s*\n\s*([a-z])/g, "$1$2");

/** Removes headers, footers and page numbers: first and last lines that repeat on most pages. */
export function dropRunningLines(pages) {
  if (pages.length < 4) {
    return pages;
  }
  const lines = pages.map((p) => p.split("\n").filter((l) => l.trim()));
  const key = (l) => (l || "").replace(/\d+/g, "#").trim().toLowerCase();
  const repeats = (at) => {
    const seen = {};
    lines.forEach((l) => (seen[key(at(l))] = (seen[key(at(l))] || 0) + 1));
    return (l) => l.length > 1 && key(at(l)) && seen[key(at(l))] > pages.length / 2;
  };
  const head = repeats((l) => l[0]);
  const foot = repeats((l) => l[l.length - 1]);
  return lines.map((l) => {
    const h = head(l);
    const f = foot(l);
    return l.slice(h ? 1 : 0, f ? -1 : undefined).join("\n");
  });
}

/** Top-level bookmarks of the PDF, as [{ t, page }] in page order. */
async function outlineStarts(doc) {
  const out = [];
  try {
    for (const item of (await doc.getOutline()) || []) {
      const dest = typeof item.dest === "string" ? await doc.getDestination(item.dest) : item.dest;
      if (dest && dest[0]) {
        const page = typeof dest[0] === "number" ? dest[0] : await doc.getPageIndex(dest[0]);
        out.push({ t: item.title, page });
      }
    }
  } catch (e) {
    return [];
  }
  out.sort((a, b) => a.page - b.page);
  return out.filter((s, k) => k === 0 || s.page !== out[k - 1].page);
}

function sectionsFromOutline(pages, starts) {
  const out = starts.map((s, k) => ({
    t: s.t,
    x: pages.slice(s.page, k + 1 < starts.length ? starts[k + 1].page : undefined).join("\n"),
  }));
  if (starts[0].page > 0) {
    out.unshift({ t: "Opening pages", x: pages.slice(0, starts[0].page).join("\n") });
  }
  return out;
}

export function sectionsFromPages(pages) {
  const out = [];
  let from = 0;
  let words = 0;
  pages.forEach((p, k) => {
    words += countWords(clean(p));
    if (words >= PAGES_PER_SECTION_WORDS || k === pages.length - 1) {
      out.push({
        t: from === k ? `Page ${k + 1}` : `Pages ${from + 1} to ${k + 1}`,
        x: pages.slice(from, k + 1).join("\n"),
      });
      from = k + 1;
      words = 0;
    }
  });
  return out;
}

/* ---------- EPUB ---------- */
async function unzip(buf) {
  const d = new DataView(buf);
  const u8 = new Uint8Array(buf);
  const dec = new TextDecoder();
  let e = -1;
  for (let k = buf.byteLength - 22; k >= Math.max(0, buf.byteLength - 65557); k--) {
    if (d.getUint32(k, true) === 0x06054b50) {
      e = k;
      break;
    }
  }
  if (e < 0) {
    throw new Error("zip");
  }
  const n = d.getUint16(e + 10, true);
  const files = {};
  let o = d.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    if (d.getUint32(o, true) !== 0x02014b50) {
      break;
    }
    const meth = d.getUint16(o + 10, true);
    const cs = d.getUint32(o + 20, true);
    const nl = d.getUint16(o + 28, true);
    const xl = d.getUint16(o + 30, true);
    const cl = d.getUint16(o + 32, true);
    const lo = d.getUint32(o + 42, true);
    files[dec.decode(u8.subarray(o + 46, o + 46 + nl))] = { meth, cs, lo };
    o += 46 + nl + xl + cl;
  }
  return async (name) => {
    const f = files[name];
    if (!f) {
      return null;
    }
    const s = f.lo + 30 + d.getUint16(f.lo + 26, true) + d.getUint16(f.lo + 28, true);
    const raw = u8.subarray(s, s + f.cs);
    if (f.meth === 0) {
      return dec.decode(raw);
    }
    if (f.meth !== 8) {
      throw new Error("method");
    }
    const st = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return dec.decode(await new Response(st).arrayBuffer());
  };
}

function parseXml(s, html) {
  const p = new DOMParser();
  let doc = p.parseFromString(s, html ? "application/xhtml+xml" : "application/xml");
  if (doc.querySelector("parsererror")) {
    doc = p.parseFromString(s, "text/html");
  }
  return doc;
}

const BLOCKS = "p,div,br,li,tr,td,th,h1,h2,h3,h4,h5,h6,section,blockquote,dt,dd,figcaption";

async function readEpub(buf, onStatus) {
  if (!window.DecompressionStream) {
    throw new FileError("This browser cannot open EPUB files. Update it, or paste the text.");
  }
  const get = await unzip(buf);
  const container = await get("META-INF/container.xml");
  if (!container) {
    throw new Error("epub");
  }
  const opfPath = parseXml(container).querySelector("rootfile").getAttribute("full-path");
  const opf = parseXml(await get(opfPath));
  const resolve = (href, base) => decodeURIComponent(new URL(href, `http://e/${base}`).pathname.slice(1));
  const manifest = {};
  opf.querySelectorAll("manifest > item").forEach((it) => (manifest[it.getAttribute("id")] = it));
  const title = (opf.getElementsByTagNameNS("*", "title")[0] || {}).textContent || "";
  const spine = [...opf.querySelectorAll("spine > itemref")]
    .filter((r) => r.getAttribute("linear") !== "no")
    .map((r) => manifest[r.getAttribute("idref")])
    .filter(Boolean);
  const titles = await contentsTitles(get, Object.values(manifest), opfPath, resolve);

  const sections = [];
  for (let k = 0; k < spine.length; k++) {
    onStatus(`Reading EPUB... part ${k + 1} of ${spine.length}`);
    const path = resolve(spine[k].getAttribute("href"), opfPath);
    const source = await get(path);
    const doc = source && parseXml(source, true);
    const body = doc && (doc.body || doc.documentElement);
    if (!body) {
      continue;
    }
    body.querySelectorAll("script,style").forEach((el) => el.remove());
    const heading = body.querySelector("h1,h2,h3");
    const t = titles[path] || (heading && heading.textContent) || "";
    body.querySelectorAll(BLOCKS).forEach((el) => el.append(" "));
    const last = sections[sections.length - 1];
    if (!t && last) {
      last.x += ` ${body.textContent}`; // a chapter that runs over several files
    } else {
      sections.push({ t, x: body.textContent });
    }
  }
  return { title, sections };
}

/** Chapter names from the book's own contents list (EPUB 3 nav or EPUB 2 ncx), by file path. */
async function contentsTitles(get, items, opfPath, resolve) {
  const titles = {};
  const add = (href, base, text) => {
    const path = resolve(href, base);
    titles[path] ||= clean(text || "");
  };
  try {
    const nav = items.find((it) => /\bnav\b/.test(it.getAttribute("properties") || ""));
    const ncx = items.find((it) => it.getAttribute("media-type") === "application/x-dtbncx+xml");
    const item = nav || ncx;
    if (item) {
      const path = resolve(item.getAttribute("href"), opfPath);
      const doc = parseXml(await get(path), !!nav);
      if (nav) {
        const list = [...doc.querySelectorAll("nav")].find((n) =>
          /toc/.test(n.getAttribute("epub:type") || ""),
        );
        (list || doc)
          .querySelectorAll("a[href]")
          .forEach((a) => add(a.getAttribute("href"), path, a.textContent));
      } else {
        doc.querySelectorAll("navPoint").forEach((p) => {
          const label = p.querySelector("navLabel > text");
          const content = p.querySelector("content");
          if (label && content) {
            add(content.getAttribute("src"), path, label.textContent);
          }
        });
      }
    }
  } catch (e) {
    // A broken contents list is not a reason to refuse the book: headings are used instead.
  }
  return titles;
}
