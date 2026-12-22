import { SUBJECTS, bookProgress, books, canOpen, isPaid, minsLeft } from "../books.js";
import { FREE } from "../config.js";
import { icon } from "../icons.js";
import { bindSearch, courseBooks, courseChips, onCourse, searchBox } from "../shelves.js";
import { state } from "../state.js";
import { progressRing, shell, view } from "../ui.js";
import { addUpload } from "../uploads.js";
import { $, esc, pad2, html } from "../util.js";
import { FILE_TYPES, readFile } from "../../../shared/files.js";

export function libraryView() {
  shell("library");
  view(
    html`<header class="head">
        <h1 class="display">Library</h1>
        <span class="label">${Object.keys(books).length} books</span>
      </header>
      ${searchBox()}
      <div id="homeBody" class="stack-16" style="gap:var(--s6)">
        ${courseChips()}
        <ul class="list card rows" id="blist"></ul>
        <section class="card crop upl" id="upl">
          <div class="card__head">
            <span class="label">Add your own</span
            ><span class="label"
              >${isPaid() ? "Unlimited" : `${state.uploads.length} / ${FREE.uploads}`}</span
            >
          </div>
          <h2 class="title">Your notes, PDFs and EPUB books</h2>
          <p class="sub">The file stays on this device. Your progress and flashcards sync to your account.</p>
          <div class="stack-8">
            <label class="btn btn--primary btn--block"
              >${icon("file")}Open a file<input
                class="sr"
                type="file"
                id="file"
                accept="${FILE_TYPES}" /></label
            ><button class="btn btn--ghost btn--block" id="pasteBtn">Paste text</button>
          </div>
          <div id="pasteBox" class="stack-8" hidden>
            <div class="field">
              <label class="label" for="pt">Title</label
              ><input id="pt" type="text" maxlength="80" placeholder="Rotational motion notes" />
            </div>
            <textarea class="field__ta" id="px" placeholder="Paste your notes here"></textarea
            ><button class="btn btn--primary" id="pSave">Save to library</button>
          </div>
          <p class="sub" id="umsg" role="status"></p>
        </section>
      </div>`,
  );
  const draw = () => {
    const bs = courseBooks().sort(
      (a, b) => a.up - b.up || SUBJECTS.indexOf(a.s) - SUBJECTS.indexOf(b.s) || a.c - b.c,
    );
    $("blist").innerHTML = bs.length
      ? bs
          .map(
            (b, k) =>
              html`<li>
                <button class="list__item" data-book="${esc(b.id)}">
                  <span class="list__idx label">${pad2(k + 1)}</span
                  ><span class="list__body"
                    ><span class="list__title">${esc(b.t)}</span
                    ><span class="list__sub"
                      >${b.ch.length}${b.ch.length === 1 ? " part" : " chapters"} · ${minsLeft(b)} min
                      left</span
                    ></span
                  ><span class="list__state"
                    >${canOpen(b) ? progressRing(bookProgress(b)) : icon("lock", "lock")}</span
                  >
                </button>
              </li>`,
          )
          .join("")
      : html`<li class="sub" style="padding:16px 0">No uploads yet. Add one below.</li>`;
  };
  draw();
  onCourse(draw);
  bindSearch();
  $("pasteBtn").onclick = () => {
    $("pasteBox").hidden = !$("pasteBox").hidden;
    if (!$("pasteBox").hidden) {
      $("px").focus();
    }
  };
  $("pSave").onclick = () => {
    const x = $("px").value.trim();
    if (x.split(/\s+/).length < 20) {
      $("umsg").textContent = "Paste at least a paragraph.";
      return;
    }
    add($("pt").value.trim() || x.split(/\s+/).slice(0, 5).join(" "), [{ t: "", x: x.replace(/\s+/g, " ") }]);
  };
  const add = async (title, sections) => {
    $("umsg").textContent = await addUpload(title, sections);
  };
  $("file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) {
      return;
    }
    const status = $("umsg");
    try {
      const book = await readFile(file, (t) => (status.textContent = t));
      await add(book.title, book.sections);
    } catch (err) {
      status.textContent = err.message;
    }
  });
}
