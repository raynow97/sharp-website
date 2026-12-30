import { FREE, LIBRARY_URL, ONLINE } from "./config.js";
import { planNow } from "./plan.js";
import { state } from "./state.js";
import { uploadChapter, uploadParts } from "./uploads.js";
import { getJson, okId } from "./util.js";
import { openstaxChapter } from "../../shared/openstax.js";

/* The library: books, chapters, progress in them, and what the plan opens. */
export const SUBJECTS = ["Physics", "Chemistry", "Biology", "Maths"];
const SUBJECT_CODES = { Physics: "phy", Chemistry: "che", Biology: "bio", Maths: "mat" };
export const COURSES = [
  ["all", "All"],
  ["jee", "JEE"],
  ["neet", "NEET"],
  ["c11", "Class 11"],
  ["c12", "Class 12"],
  ["up", "My uploads"],
];
const COURSE_FILTERS = {
  all: () => true,
  jee: (b) => !b.up && b.s !== "Biology",
  neet: (b) => !b.up && b.s !== "Maths",
  c11: (b) => b.c === 11,
  c12: (b) => b.c === 12,
  up: (b) => !!b.up,
};
export const inCourse = (b, course) => (COURSE_FILTERS[course] || COURSE_FILTERS.all)(b);

export let libraryIndex = null;
let indexPromise = null;
export let books = {};
export function loadIndex() {
  return (
    indexPromise ||
    (indexPromise = getJson(`${LIBRARY_URL}index.json`)
      .then((d) => {
        libraryIndex = ((d && d.chapters) || []).filter((c) => c && okId(c.id));
        buildBooks();
        return libraryIndex;
      })
      .catch((e) => {
        indexPromise = null;
        throw e;
      }))
  );
}
export function buildBooks() {
  const B = {};
  for (const c of libraryIndex || []) {
    const id = `${SUBJECT_CODES[c.s]}-${c.c}`;
    if (!SUBJECT_CODES[c.s]) {
      continue;
    }
    const b = B[id] || (B[id] = { id, s: c.s, c: +c.c, t: `${c.s} Class ${c.c}`, ch: [] });
    b.ch.push({ id: c.id, t: c.t, n: c.n, w: c.w || 700, os: c.k === "os" });
  }
  for (const b of Object.values(B)) {
    b.ch.sort((x, y) => x.os - y.os || x.n - y.n);
  }
  state.uploads.forEach((u, k) => {
    const ch = uploadParts(u).map((part, p) => ({ id: `up:${u.id}:${p}`, t: part.t, n: p + 1, w: part.w }));
    B[`up-${u.id}`] = { id: `up-${u.id}`, s: "Upload", c: 0, t: u.t, ch, up: true, k };
  });
  books = B;
}
export const bookOf = (itemId) => Object.values(books).find((b) => b.ch.some((c) => c.id === itemId));
export function chapterProgress(c) {
  const p = state.progress[c.id];
  if (!p) {
    return 0;
  }
  const n = p.n || c.w;
  return n > 1 ? Math.min(1, p.p / (n - 1)) : 0;
}
export function bookProgress(b) {
  let tw = 0;
  let rw = 0;
  for (const c of b.ch) {
    tw += c.w;
    rw += c.w * chapterProgress(c);
  }
  return tw ? rw / tw : 0;
}
export function minsLeft(b) {
  let w = 0;
  for (const c of b.ch) {
    w += c.w * (1 - chapterProgress(c));
  }
  return Math.max(0, Math.round((w * 1.25) / state.settings.wpm));
}
export const isPaid = () => !ONLINE || planNow().pro;
export function canOpen(b) {
  if (isPaid()) {
    return true;
  }
  if (b.up) {
    return b.k < FREE.uploads;
  }
  return FREE.books.includes(b.id);
}

/* ---------- chapter text ---------- */
const chapterCache = {};
export async function chapter(id) {
  if (chapterCache[id]) {
    return chapterCache[id];
  }
  if (id.startsWith("up:")) {
    const [, uploadId, part] = id.split(":");
    return (chapterCache[id] = await uploadChapter(uploadId, +part));
  }
  if (id.startsWith("os-")) {
    return (chapterCache[id] = await openstaxChapter((libraryIndex || []).find((c) => c.id === id)));
  }
  const d = await getJson(`${LIBRARY_URL + id}.json`);
  if (!d || typeof d.x !== "string") {
    throw new Error("empty");
  }
  return (chapterCache[id] = { t: d.t || "Chapter", x: d.x });
}
