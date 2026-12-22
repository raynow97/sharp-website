/* The homepage reader: library, paste, files and share links. No account, nothing leaves the browser. */
import { chosenSpeed } from "./calculator.js";
import { SAMPLES } from "./samples.js";
import { pack, unpack } from "./share-link.js";
import { storage, storedJson } from "./storage.js";
import "./theme.js";
import { $, esc, getJson, html } from "../shared/dom.js";
import { readFile } from "../shared/files.js";
import { openstaxChapter } from "../shared/openstax.js";
import { focusIndex, pauseFactor, splitWords } from "../shared/pacing.js";

let words = [];
let at = 0;
let playing = false;
let timer = null;
let textKey = ""; // which text the saved place belongs to
let title = SAMPLES[0].t;
let body = SAMPLES[0].x;
const wordBox = $("w");
const wpm = $("wpm");
const pick = $("pick");
let weights = [0];
const LIBRARY_URL = "/library/";
const SUBJECTS = ["Physics", "Chemistry", "Biology", "Maths"];
const chapterCache = {};
const okId = (s) => typeof s === "string" && /^[a-z0-9-]{1,60}$/.test(s);
let chapters = null;
let indexPromise = null;
let filter = { s: "Physics", c: 11 };
let recent = [];
let ownTitle = null;
let picked = "s0";
const savedFilter = storedJson("sharp-lib-f");
if (savedFilter && SUBJECTS.includes(savedFilter.s) && [11, 12].includes(savedFilter.c)) {
  filter = savedFilter;
}
const savedRecent = storedJson("sharp-lib-recent");
if (Array.isArray(savedRecent)) {
  recent = savedRecent.filter((c) => c && okId(c.id) && typeof c.t === "string").slice(0, 6);
}
const duration = (ms) => {
  const s = ms / 1000;
  return s < 55 ? `${Math.max(1, Math.round(s / 5) * 5)} sec` : `${Math.round(s / 60)} min`;
};
const timeLeft = (k) => ((weights[words.length] - weights[k]) * 60000) / +wpm.value;
function fitWord(n) {
  wordBox.style.fontSize = "";
  if (n < 10) {
    return;
  }
  const r = wordBox.children[2];
  if (r.clientWidth > 0 && r.scrollWidth > r.clientWidth) {
    wordBox.style.fontSize = `${((parseFloat(getComputedStyle(wordBox).fontSize) * r.clientWidth) / r.scrollWidth) * 0.96}px`;
  }
}
function contextHtml(k) {
  let a = k;
  let b = k;
  while (a > 0 && k - a < 6 && !/[.!?]$/.test(words[a - 1])) {
    a--;
  }
  while (b < words.length - 1 && b - k < 6 && !/[.!?]$/.test(words[b])) {
    b++;
  }
  const before = words.slice(a, k).join(" ");
  const after = words.slice(k + 1, b + 1).join(" ");
  return html`${esc(before)} <b>${esc(words[k])}</b> ${esc(after)}`;
}
function show(k) {
  const w = words[k] || "";
  const p = focusIndex(w.length);
  wordBox.children[0].textContent = w.slice(0, p);
  wordBox.children[1].textContent = w.charAt(p);
  wordBox.children[2].textContent = w.slice(p + 1);
  fitWord(w.length);
  $("ctx").innerHTML = contextHtml(k);
  $("left").textContent = k >= words.length - 1 ? "End of text" : `${duration(timeLeft(k))} left`;
  const pc = words.length > 1 ? Math.round((k / (words.length - 1)) * 100) : 0;
  $("pct").textContent = `${pc}%`;
  $("trk").style.width = `${pc}%`;
}
function idle() {
  wordBox.style.fontSize = "";
  wordBox.children[0].textContent = "Press ";
  wordBox.children[1].textContent = "t";
  wordBox.children[2].textContent = "o play";
  $("ctx").innerHTML = contextHtml(0);
  $("left").textContent = `${words.length} words, about ${duration(timeLeft(0))}`;
  $("pct").textContent = "0%";
  $("trk").style.width = "0";
}
function delay(w) {
  return (60000 / +wpm.value) * pauseFactor(w);
}
function tick() {
  if (!playing) {
    return;
  }
  show(at);
  const d = delay(words[at]);
  if (at >= words.length - 1) {
    stop();
    return;
  }
  at++;
  timer = setTimeout(tick, d);
}
function paintPlayButton(p) {
  $("pico").innerHTML = p
    ? html`<path d="M6 4h4v16H6zM14 4h4v16h-4z" />`
    : html`<path d="M7 4l13 8-13 8z" />`;
  $("play").setAttribute("aria-label", p ? "Pause" : "Play");
}
function save() {
  if (textKey) {
    storage.set(`sharp-pos-${textKey}`, String(at));
  }
}
function play() {
  if (!words.length) {
    return;
  }
  if (at >= words.length - 1) {
    at = 0;
  }
  playing = true;
  paintPlayButton(true);
  $("play").classList.remove("hint");
  $("reader").classList.add("on");
  tick();
}
function stop() {
  playing = false;
  clearTimeout(timer);
  paintPlayButton(false);
  $("reader").classList.remove("on");
  save();
}
function toggle() {
  playing ? stop() : play();
}
function hashKey(s) {
  let h = 0;
  for (let k = 0; k < s.length; k++) {
    h = (h * 31 + s.charCodeAt(k)) | 0;
  }
  return `t${(h >>> 0).toString(36)}`;
}
/** The licence line that OpenStax sections must show. */
function showCredit(chapter) {
  const line = $("attr");
  line.hidden = !(chapter && chapter.a);
  line.textContent = "";
  if (line.hidden) {
    return;
  }
  line.append(`${chapter.a} `);
  if (/^https:\/\//.test(chapter.l)) {
    const a = document.createElement("a");
    Object.assign(a, { href: chapter.l, target: "_blank", rel: "noopener", textContent: "Original section" });
    line.append(a);
  }
}
function load(t, x, k) {
  stop();
  showCredit(chapterCache[k]);
  title = t;
  body = x;
  textKey = k;
  words = splitWords(x);
  weights = [0];
  for (let k = 0; k < words.length; k++) {
    weights.push(weights[k] + pauseFactor(words[k]));
  }
  at = Math.min(+storage.get(`sharp-pos-${k}`) || 0, Math.max(0, words.length - 1));
  if (at > 0) {
    show(at);
  } else {
    idle();
  }
  $("link").value = "";
  $("pShare").hidden || makeLink();
}
function options(extra) {
  if (extra !== undefined) {
    ownTitle = extra;
  }
  pick.textContent = "";
  const add = (v, t) => {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    pick.appendChild(o);
  };
  SAMPLES.forEach((c, k) => add(`s${k}`, c.t));
  if (ownTitle) {
    add("mine", ownTitle);
  }
  recent.forEach((c) => add(`l:${c.id}`, c.t));
  pick.value = picked;
}
function loadIndex() {
  return (
    indexPromise ||
    (indexPromise = getJson(`${LIBRARY_URL}index.json`)
      .then((d) => {
        if (!d || !Array.isArray(d.chapters)) {
          throw new Error("index");
        }
        return (chapters = d.chapters.filter((c) => c && okId(c.id)));
      })
      .catch((e) => {
        indexPromise = null;
        throw e;
      }))
  );
}
async function furtherReading(id) {
  const e = (await loadIndex()).find((c) => c.id === id);
  const c = await openstaxChapter(e);
  return { ...c, t: `${e.s} ${e.c}: ${e.t}`.slice(0, 80) };
}
async function openChapter(id) {
  if (!chapterCache[id] && id.startsWith("os-")) {
    chapterCache[id] = await furtherReading(id);
  }
  if (!chapterCache[id]) {
    const d = await getJson(`${LIBRARY_URL + id}.json`);
    if (!d || typeof d.x !== "string" || !d.x.trim()) {
      throw new Error("empty");
    }
    chapterCache[id] = {
      t: ((d.s && d.c ? `${d.s} ${d.c}: ` : "") + (d.t || "Chapter")).slice(0, 80),
      x: d.x,
    };
  }
  return chapterCache[id];
}
function readChapter(id, c) {
  recent = [{ id, t: c.t }, ...recent.filter((r) => r.id !== id)].slice(0, 6);
  storage.set("sharp-lib-recent", JSON.stringify(recent));
  storage.set("sharp-last", id);
  picked = `l:${id}`;
  options();
  load(c.t, c.x, id);
}
/* When config.js turns HOMEPAGE_LIMIT on, the homepage library opens only the books that a free account
   opens. Links that teachers share still open any chapter. */
const isLocked = (c) => {
  const { HOMEPAGE_LIMIT, FREE } = window.SHARP_CONFIG || {};
  return !!HOMEPAGE_LIMIT && !FREE.books.includes(`${c.s.slice(0, 3).toLowerCase()}-${c.c}`);
};
function renderLib() {
  document
    .querySelectorAll("#pLib .chip")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.s ? b.dataset.s === filter.s : +b.dataset.c === filter.c),
      ),
    );
  if (!chapters) {
    return;
  }
  const L = $("lList");
  const rows = chapters.filter((c) => c.s === filter.s && +c.c === filter.c).sort((a, b) => a.n - b.n);
  const sp = (cl, t) => {
    const e = document.createElement("span");
    if (cl) {
      e.className = cl;
    }
    e.textContent = t;
    return e;
  };
  L.textContent = "";
  $("lMsg").textContent = rows.length
    ? ""
    : `No ${filter.s} chapters for class ${filter.c} yet. Paste text opens your own.`;
  rows.sort((a, b) => (a.k === "os") - (b.k === "os") || a.n - b.n);
  let hd = false;
  rows.forEach((c) => {
    if (c.k === "os" && !hd) {
      hd = true;
      const h = document.createElement("p");
      h.className = "lh";
      h.textContent = "Further reading from OpenStax";
      L.appendChild(h);
    }
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ch";
    b.dataset.id = c.id;
    const pos = +storage.get(`sharp-pos-${c.id}`) || 0;
    const pc = c.w > 1 ? Math.round((pos / (c.w - 1)) * 100) : 0;
    if (isLocked(c)) {
      b.append(sp("", c.n), document.createTextNode(c.t), sp("", ""), sp("m", "Lifetime"));
      L.appendChild(b);
      return;
    }
    b.append(
      sp("", c.n),
      document.createTextNode(c.t),
      sp(`rd${pc >= 97 ? " done" : ""}`, pos > 0 ? (pc >= 97 ? "Read" : `${Math.max(1, pc)}% read`) : ""),
      sp("m", `${Math.max(1, Math.round((c.w * 1.3) / +wpm.value))} min`),
    );
    L.appendChild(b);
  });
}
async function openLib() {
  save();
  renderLib();
  const m = $("lMsg");
  if (!chapters) {
    m.textContent = "Loading chapters...";
    try {
      await loadIndex();
    } catch (e) {
      m.textContent = "Could not load the library. Check your connection and try again.";
      return;
    }
  }
  renderLib();
  $("pLib").scrollIntoView({ block: "nearest" });
}
pick.addEventListener("change", () => {
  const v = pick.value;
  if (v.startsWith("l:")) {
    const id = v.slice(2);
    openChapter(id)
      .then((c) => {
        if (pick.value === v) {
          readChapter(id, c);
        }
      })
      .catch(() => {
        pick.value = picked;
        $("left").textContent = "Could not open that chapter.";
      });
    return;
  }
  picked = v;
  storage.set("sharp-last", "");
  if (v === "mine") {
    const m = storedJson("sharp-mine");
    if (m && m.x) {
      load(m.t, m.x, hashKey(m.x));
    }
    return;
  }
  const s = SAMPLES[+v.slice(1)];
  load(s.t, s.x, v);
});
function readOwn(t, x) {
  storage.set("sharp-mine", JSON.stringify({ t, x }));
  storage.set("sharp-last", "");
  picked = "mine";
  options(t);
  load(t, x, hashKey(x));
}
$("play").addEventListener("click", toggle);
$("word").addEventListener("click", toggle);
$("back").addEventListener("click", () => {
  at = Math.max(0, at - 10);
  show(at);
  save();
});
$("fwd").addEventListener("click", () => {
  at = Math.min(words.length - 1, at + 10);
  show(at);
  save();
});
$("track").addEventListener("click", (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  at = Math.round(((e.clientX - r.left) / r.width) * (words.length - 1));
  show(at);
  save();
});
wpm.addEventListener("input", () => {
  $("wpmv").textContent = `${wpm.value} wpm`;
  storage.set("sharp-wpm", wpm.value);
  if (!playing && at === 0) {
    idle();
  } else if (!playing) {
    show(at);
  }
  if (!$("pLib").hidden) {
    renderLib();
  }
});
const PANELS = [
  ["pPaste", "bPaste"],
  ["pShare", "bShare"],
  ["pLib", "bLib"],
];
function panel(id, btn) {
  const open = id ? $(id).hidden : false;
  PANELS.forEach(([p, b]) => {
    $(p).hidden = true;
    $(b).setAttribute("aria-expanded", "false");
  });
  if (open) {
    $(id).hidden = false;
    $(btn).setAttribute("aria-expanded", "true");
  }
  return open;
}
$("bLib").addEventListener("click", () => {
  if (panel("pLib", "bLib")) {
    openLib();
  }
});
$("navLib").addEventListener("click", () => {
  if ($("pLib").hidden) {
    panel("pLib", "bLib");
    openLib();
  }
});
$("pLib").addEventListener("click", async (e) => {
  const f = e.target.closest(".chip");
  if (f) {
    if (f.dataset.s) {
      filter.s = f.dataset.s;
    } else {
      filter.c = +f.dataset.c;
    }
    storage.set("sharp-lib-f", JSON.stringify(filter));
    renderLib();
    return;
  }
  const b = e.target.closest(".ch");
  if (!b || b.dataset.busy) {
    return;
  }
  const id = b.dataset.id;
  if (isLocked(chapters.find((c) => c.id === id))) {
    location.href = `/app/#read/${id}`;
    return;
  }
  const m = b.lastChild;
  const old = m.textContent;
  b.dataset.busy = "1";
  m.textContent = "Opening...";
  try {
    const c = await openChapter(id);
    readChapter(id, c);
    panel();
    $("reader").scrollIntoView();
  } catch (err) {
    delete b.dataset.busy;
    m.textContent = old;
    $("lMsg").textContent = "Could not open that chapter. Try again.";
  }
});
$("bPaste").addEventListener("click", () => {
  if (panel("pPaste", "bPaste")) {
    $("mine").focus();
  }
});
$("bShare").addEventListener("click", () => {
  if (panel("pShare", "bShare")) {
    makeLink();
  }
});
$("go").addEventListener("click", () => {
  const v = $("mine").value.trim();
  if (!v) {
    $("mine").focus();
    return;
  }
  const first = v.split(/\s+/).slice(0, 5).join(" ");
  if (fileTitle && v === fileText) {
    readOwn(fileTitle, v);
  } else {
    readOwn(first.length > 40 ? `${first.slice(0, 40)}...` : `${first}...`, v);
  }
  panel("pPaste", "bPaste");
  play();
});
let fileTitle = null;
let fileText = null;
$("file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) {
    return;
  }
  const m = $("fmsg");
  try {
    const book = await readFile(f, (t) => (m.textContent = t));
    const x = book.sections.map((s) => s.x).join(" ");
    $("mine").value = x;
    fileTitle = book.title.slice(0, 80);
    fileText = x;
    m.textContent = `${f.name}: ${x.split(" ").length} words. Press Read this.`;
  } catch (err) {
    m.textContent = err.message;
  }
});
async function makeLink() {
  const base =
    location.origin && location.origin !== "null"
      ? location.origin + location.pathname
      : "https://getsharpapp.com/";
  if (chapterCache[textKey]) {
    $("link").value = `${base}#c=${textKey}&w=${wpm.value}`;
    $("smsg").textContent = "Anyone with the link opens this chapter at your speed.";
    return;
  }
  const code = await pack({ t: title, x: body, w: +wpm.value });
  $("link").value = `${base}#r=${code}`;
  $("smsg").textContent =
    code.length > 6000
      ? "This link is long. Most chat apps still open it, but shorter passages share best."
      : "Anyone with the link opens this text at your speed. The text travels inside the link, so nothing is stored on a server.";
}
$("copy").addEventListener("click", async () => {
  const l = $("link");
  try {
    await navigator.clipboard.writeText(l.value);
    $("copy").textContent = "Copied";
  } catch (e) {
    l.select();
    $("copy").textContent = "Select and copy";
  }
  setTimeout(() => ($("copy").textContent = "Copy link"), 1800);
});
$("cSet").addEventListener("click", () => {
  wpm.value = chosenSpeed();
  wpm.dispatchEvent(new Event("input"));
  $("reader").scrollIntoView();
});
$("tryShare").addEventListener("click", () => {
  if ($("pPaste").hidden) {
    panel("pPaste", "bPaste");
  }
});
document.addEventListener("keydown", (e) => {
  if (/^(TEXTAREA|INPUT|SELECT|BUTTON|SUMMARY|A)$/.test(e.target.tagName)) {
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    toggle();
  } else if (e.code === "ArrowLeft") {
    at = Math.max(0, at - 10);
    show(at);
  } else if (e.code === "ArrowRight") {
    at = Math.min(words.length - 1, at + 10);
    show(at);
  }
});
addEventListener("pagehide", save);
const savedSpeed = +storage.get("sharp-wpm");
if (savedSpeed >= 100 && savedSpeed <= 700) {
  wpm.value = savedSpeed;
  $("wpmv").textContent = `${savedSpeed} wpm`;
}
const own = storedJson("sharp-mine");
options(own && own.t);
async function boot() {
  const h = location.hash;
  if (h.startsWith("#r=")) {
    try {
      const o = await unpack(h.slice(3));
      if (o && typeof o.x === "string" && o.x.trim()) {
        if (o.w >= 100 && o.w <= 700) {
          wpm.value = o.w;
          $("wpmv").textContent = `${o.w} wpm`;
        }
        readOwn(String(o.t || "Shared text").slice(0, 80), o.x);
        history.replaceState(null, "", `${location.pathname}#reader`);
        $("reader").scrollIntoView();
        return;
      }
    } catch (e) {
      console.warn("share link", e); // a cut-off link: open the usual text
    }
  }
  if (own && own.x) {
    $("mine").value = own.x;
    picked = pick.value = "mine";
    load(own.t, own.x, hashKey(own.x));
  } else {
    load(SAMPLES[0].t, SAMPLES[0].x, "s0");
  }
  const c = h.match(/^#c=([a-z0-9-]{1,60})(?:&w=(\d+))?$/);
  const last = c ? c[1] : storage.get("sharp-last");
  const k0 = textKey;
  if (okId(last)) {
    try {
      const d = await openChapter(last);
      if (playing || textKey !== k0) {
        return;
      }
      if (c) {
        const w = +c[2];
        if (w >= 100 && w <= 700) {
          wpm.value = w;
          $("wpmv").textContent = `${w} wpm`;
        }
      }
      readChapter(last, d);
      if (c) {
        history.replaceState(null, "", `${location.pathname}#reader`);
        $("reader").scrollIntoView();
      }
    } catch (e) {
      console.warn("chapter", last, e);
    }
  }
}
boot();
