import { bookProgress, books, canOpen, chapterProgress, minsLeft } from "../books.js";
import { FREE, NATIVE, UPGRADE_HINT } from "../config.js";
import { cardsFull, liveCards, makeBookCards } from "../flashcards.js";
import { icon } from "../icons.js";
import { state } from "../state.js";
import { confirmBox, progressBar, progressRing, shell, toast, view } from "../ui.js";
import { removeUpload } from "../uploads.js";
import { $, esc, formatNumber, pad2, html } from "../util.js";
import { missingView } from "./profile.js";

export function bookView(id) {
  const b = books[id];
  if (!b) {
    missingView();
    return;
  }
  shell("library");
  const p = bookProgress(b);
  const lock = !canOpen(b);
  const nx = b.ch.find((c) => chapterProgress(c) < 0.97) || b.ch[0];
  const nc = liveCards().filter((c) => c.deck === b.id).length;
  let hd = false;
  view(
    html`<div class="topbar topbar--nav">
        <a class="iconbtn" href="#library" aria-label="Back">${icon("back")}</a
        ><span class="label">${esc(b.up ? "Upload" : b.s)}</span><span class="iconbtn-spacer"></span>
      </div>
      <header class="bookhead">
        <div class="stack-8">
          <h1 class="display">${esc(b.t)}</h1>
          <p class="sub">
            ${b.ch.length}${b.ch.length === 1 ? " part" : " chapters"} · ${minsLeft(b)} min left at
            ${state.settings.wpm} wpm
          </p>
        </div>
        <div class="bookhead__stat">
          ${progressRing(p, 52)}<span class="num num--md">${Math.round(p * 100)}%</span>
        </div>
      </header>
      ${
        lock
          ? html`<div class="card card--quiet">
              <p class="sub">
                ${
                  NATIVE
                    ? `This book is not in your plan. ${UPGRADE_HINT}`
                    : "This book is part of Sharp Lifetime. One payment opens every book, uploads and unlimited flashcards."
                }
              </p>
              ${NATIVE ? "" : html`<a class="btn btn--primary" href="#unlock">Unlock lifetime</a>`}
            </div>`
          : html`<div class="grid-2">
                <a class="btn btn--primary" href="#read/${esc(nx.id)}"
                  >${icon("play")}${p > 0 ? "Resume" : "Start"}</a
                ><button class="btn btn--ghost" id="gen">
                  ${nc ? `${nc} flashcards` : "Make flashcards"}
                </button>
              </div>
              <p class="sub" id="gmsg" role="status"></p>`
      }
      <ul class="list card rows">
        ${b.ch
          .map((c) => {
            const cp = chapterProgress(c);
            const h =
              c.os && !hd
                ? ((hd = true),
                  html`<li class="label" style="padding:18px 0 8px">Further reading from OpenStax</li>`)
                : "";
            const status = lock
              ? icon("lock", "lock")
              : cp >= 0.97
                ? icon("check")
                : cp > 0
                  ? html`<span class="label label--ink">${Math.round(cp * 100)}%</span>`
                  : "";
            return html`${h}
              <li class="${c.id === state.last ? "is-current" : ""}">
                <a class="list__item" href="#read/${esc(c.id)}">
                  <span class="list__idx label">${pad2(c.n)}</span>
                  <span class="list__body">
                    <span class="list__title">${esc(c.t)}</span>
                    <span class="list__sub"
                      >${formatNumber(c.w)} words ·
                      ${Math.max(1, Math.round((c.w * (1 - cp)) / state.settings.wpm))} min</span
                    >
                    ${cp > 0 && cp < 0.97 ? progressBar(cp) : ""}
                  </span>
                  <span class="list__state">${status}</span>
                </a>
              </li>`;
          })
          .join("")}
      </ul>`,
  );
  if (b.up) {
    const d = document.createElement("div");
    d.className = "danger";
    d.innerHTML = html`<button class="textlink textlink--quiet" id="rmUp">Remove from library</button>
      <p class="sub sub--sm">Deletes the file from this device, with its progress and flashcards.</p>`;
    $("main").firstChild.appendChild(d);
    $("rmUp").onclick = () =>
      confirmBox(
        `Remove ${b.t.slice(0, 40)}?`,
        "The file, its progress and its flashcards will be deleted.",
        "Remove",
        async () => {
          await removeUpload(b);
          toast("Removed");
          location.hash = "#library";
        },
      );
  }
  const g = $("gen");
  if (g) {
    g.onclick = async () => {
      if (nc) {
        location.hash = `#deck/${b.id}`;
        return;
      }
      g.disabled = true;
      const status = $("gmsg");
      const n = await makeBookCards(b, (t) => (status.textContent = t));
      if (!status.isConnected) {
        return; // the reader moved on
      }
      g.disabled = false;
      status.textContent = n
        ? `${n} cards made from this book.`
        : cardsFull()
          ? `Free accounts keep ${FREE.cards} cards.${NATIVE ? "" : " Lifetime has no limit."}`
          : "No clear facts found to turn into cards.";
      if (n) {
        setTimeout(() => (location.hash = `#deck/${b.id}`), 700);
      }
    };
  }
}
