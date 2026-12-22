import { active } from "./activity.js";
import { COURSES, SUBJECTS, bookProgress, books, canOpen, inCourse } from "./books.js";
import { glyph, icon } from "./icons.js";
import { progressBar } from "./ui.js";
import { $, addDays, dateKey, esc, pad2, html } from "./util.js";

function bookCard(b, k) {
  const p = bookProgress(b);
  const lock = !canOpen(b);
  return html`<button class="book" data-book="${esc(b.id)}">
    <span class="book__cover crop"
      ><span class="label book__idx">${b.up ? "U" : b.s.charAt(0)}${pad2(k + 1)}</span>${glyph(
        b.up ? "Upload" : b.s,
      )}</span
    ><span class="book__title">${esc(b.up ? b.t : b.s + (b.c === 11 ? " Part I" : " Part II"))}</span
    ><span class="book__meta"
      ><span class="label">${b.up ? "Upload" : `Class ${b.c}`}</span
      ><span class="label">${lock ? icon("lock", "lock") : `${Math.round(p * 100)}%`}</span></span
    >${progressBar(p, "bar--thin")}
  </button>`;
}
export function weekStrip() {
  const t = dateKey();
  const d = new Date();
  const dow = (d.getDay() + 6) % 7;
  const mon = addDays(t, -dow);
  const days = [..."MTWTFSS"].map((letter, k) => {
    const date = addDays(mon, k);
    const done = active(date);
    const today = date === t && !done;
    return html`<div class="week__day${done ? " is-done" : ""}${today ? " is-today" : ""}">
      <span class="label">${letter}</span><span class="week__dot">${done ? icon("check") : ""}</span>
    </div>`;
  });
  return html`<div class="week">${days.join("")}</div>`;
}

const COURSE_KEY = "sharp-course";
let course = "all";
try {
  course = localStorage.getItem(COURSE_KEY) || "all";
} catch (e) {
  // storage is blocked: show everything
}
export const courseBooks = () => Object.values(books).filter((b) => inCourse(b, course));

let repaint = () => {};
/** The screen on show registers how to redraw its books when the course changes. */
export const onCourse = (fn) => (repaint = fn);

/** Picks a course, then repaints the chips and the books on screen. */
export function setCourse(next) {
  course = next;
  try {
    localStorage.setItem(COURSE_KEY, course);
  } catch (e) {
    // the choice lasts until the page closes
  }
  document.querySelectorAll("[data-course]").forEach((b) => {
    const on = b.dataset.course === course;
    b.classList.toggle("is-on", on);
    b.setAttribute("aria-pressed", on);
  });
  repaint();
}

export function shelves() {
  const list = courseBooks();
  let h = "";
  const groups =
    course === "up"
      ? [["Upload", "My uploads"]]
      : SUBJECTS.map((s) => [s, s]).concat([["Upload", "My uploads"]]);
  for (const [s, t] of groups) {
    const bs = list.filter((b) => (b.up ? "Upload" : b.s) === s).sort((a, b) => a.c - b.c);
    if (!bs.length && s !== "Upload") {
      continue;
    }
    if (s === "Upload" && course !== "all" && course !== "up") {
      continue;
    }
    h += html`<section class="shelf">
      <div class="shelf__head">
        <h2 class="shelf__title">${t}</h2>
        <span class="label">${pad2(bs.length)}${bs.length === 1 ? " book" : " books"}</span>
      </div>
      <div class="shelf__row">
        ${bs.map(bookCard).join("")}${
          s === "Upload"
            ? html`<a class="book book--add" href="#library"
                ><span class="book__cover crop">${icon("plus")}</span
                ><span class="book__title">Add your own</span
                ><span class="book__meta"><span class="label">PDF, EPUB, text</span></span></a
              >`
            : ""
        }
      </div>
    </section>`;
  }
  return h;
}
function searchResults(q) {
  q = q.trim().toLowerCase();
  if (!q) {
    return "";
  }
  const rows = [];
  for (const b of Object.values(books)) {
    if (b.t.toLowerCase().includes(q)) {
      rows.push({
        h: `#book/${b.id}`,
        t: b.t,
        s: `${Math.round(bookProgress(b) * 100)}% read`,
        l: b.up ? "Upload" : b.s,
      });
    }
    for (const c of b.ch) {
      if (c.t.toLowerCase().includes(q)) {
        rows.push({ h: `#read/${c.id}`, t: c.t, s: b.t + (c.os ? " · OpenStax" : ""), l: pad2(c.n) });
      }
    }
  }
  if (!rows.length) {
    return html`<p class="empty">Nothing matches "${esc(q)}".</p>`;
  }
  return html`<ul class="list results card">
    ${rows
      .slice(0, 40)
      .map(
        (r) =>
          html`<li>
            <a class="list__item" href="${r.h}"
              ><span class="list__idx label">${esc(r.l).slice(0, 4)}</span
              ><span class="list__body"
                ><span class="list__title">${esc(r.t)}</span><span class="list__sub">${esc(r.s)}</span></span
              >${icon("next", "ic--dim")}</a
            >
          </li>`,
      )
      .join("")}
  </ul>`;
}
export function courseChips() {
  return html`<div class="chips" role="group" aria-label="Course">
    ${COURSES.map(
      ([k, t]) =>
        html`<button
          class="chip${k === course ? " is-on" : ""}"
          data-course="${k}"
          aria-pressed="${k === course}"
        >
          ${t}
        </button>`,
    ).join("")}
  </div>`;
}

/** Search box shared by Home and Library. While there is a query, the results replace the page body. */
export const searchBox = () =>
  html`<label class="search"
      >${icon("search")}<input
        id="q"
        type="search"
        placeholder="Search books and chapters"
        autocomplete="off"
        aria-label="Search books and chapters"
    /></label>
    <div id="res"></div>`;

export function bindSearch() {
  $("q").addEventListener("input", (e) => {
    const q = e.target.value;
    $("res").innerHTML = searchResults(q);
    $("homeBody").hidden = !!q.trim();
  });
}
