import { bookOf, canOpen, chapter } from "../books.js";
import { NATIVE } from "../config.js";
import { isDue, liveCards, makeChapterCards } from "../flashcards.js";
import { icon } from "../icons.js";
import { isPageView, jumpTo, open, paint, play, player, stop, toggle } from "../player.js";
import { save, state } from "../state.js";
import { queueSync } from "../sync.js";
import { goUnlock, shell } from "../ui.js";
import { $, esc, html, pad2 } from "../util.js";
import { lineCard } from "./line-card.js";
import { missingView } from "./profile.js";
import { nextSentence, previousSentence, splitWords } from "../../../shared/pacing.js";

const WORD_SIZES = { S: 0.8, M: 1, L: 1.2 };

export async function readerView(id) {
  const book = bookOf(id);
  if (!book) {
    missingView();
    return;
  }
  if (!canOpen(book)) {
    if (NATIVE) {
      location.replace(`#book/${book.id}`); // the phone apps have no paywall to show in place of the chapter
    }
    goUnlock();
    return;
  }
  const at = book.ch.findIndex((c) => c.id === id);
  shell("", true);
  $("main").innerHTML = markup(book, book.ch[at], book.ch[at + 1]);
  bind(book, book.ch[at]);
  applyView();
  $("reader").style.setProperty("--word-scale", WORD_SIZES[state.settings.font] || 1);
  $("rw").classList.toggle("multi", state.settings.chunk > 1);

  let text;
  try {
    text = await chapter(id);
  } catch (e) {
    $("rmsg").textContent = id.startsWith("os-")
      ? "Could not load this OpenStax section. Check your connection."
      : "Could not open this chapter. Check your connection and try again.";
    return;
  }
  if (location.hash !== `#read/${id}`) {
    return; // the reader left while the text was loading
  }
  const words = splitWords(text.x);
  const saved = state.progress[id];
  open(id, words, saved && saved.p < words.length - 1 ? saved.p : 0);
  state.last = id;
  save();
  paint();
  $("rmsg").textContent = player.i === 0 ? "Press play, or tap the word, to start." : "";
  if (text.a) {
    credit(text);
  }
}

function markup(book, ch, next) {
  const bookUrl = `#book/${esc(book.id)}`;
  return html`<div class="reader" id="reader">
    <div class="topbar">
      <a class="iconbtn" href="${bookUrl}" aria-label="Close">${icon("x")}</a>
      <div class="reader__ch">
        <span class="label">${esc(book.up ? "Upload" : `${book.s} ${book.c}`)} · ${pad2(ch.n)}</span>
        <span>${esc(ch.t)}</span>
      </div>
      <button
        class="iconbtn"
        id="rcard"
        aria-label="Make a flashcard from this line"
        title="Make a flashcard"
      >
        ${icon("cards")}
      </button>
      <button class="iconbtn" id="rview"></button>
    </div>
    <div class="reader__stage" id="rstage">
      <div class="rsvp" id="rw">
        <span class="rsvp__l"></span><span class="rsvp__f"></span><span class="rsvp__r"></span>
      </div>
      <p class="reader__ctx" id="rctx"></p>
      <div class="reader__page" id="rpage" tabindex="0" aria-label="Chapter text"></div>
      <p class="reader__msg" id="rmsg" role="status">Loading...</p>
      <div class="reader__end" id="rend" hidden>
        <span class="label">Chapter done</span>
        <div class="grid-2">
          <button class="btn btn--primary" id="rtest">Test yourself</button>
          ${
            next
              ? html`<a class="btn btn--ghost" href="#read/${esc(next.id)}">Next chapter</a>`
              : html`<a class="btn btn--ghost" href="${bookUrl}">Back to book</a>`
          }
        </div>
        <p class="sub" id="rtestmsg" role="status"></p>
      </div>
    </div>
    <div class="reader__foot">
      <div class="track" id="rtrack">
        <div class="bar"><i id="rbar" style="width:0"></i></div>
      </div>
      <div class="meta">
        <span class="label label--ink" id="rpct">0%</span><span class="label" id="rleft"></span>
      </div>
      <div class="reader__ctl">
        <div class="stepper">
          <button class="stepper__btn" id="rslow" aria-label="Slower">${icon("minus")}</button>
          <span class="stepper__val" id="rwpm">${state.settings.wpm} wpm</span>
          <button class="stepper__btn" id="rfast" aria-label="Faster">${icon("plus")}</button>
        </div>
        <button class="playbtn" id="rplay" aria-label="Play">${icon("play")}</button>
        <div class="reader__skip">
          <button class="iconbtn" id="rback" aria-label="Back one sentence" title="Back one sentence">
            ${icon("rew")}
          </button>
          <button class="iconbtn" id="rfwd" aria-label="Forward one sentence" title="Forward one sentence">
            ${icon("fwd")}
          </button>
        </div>
      </div>
      <p class="attr" id="rattr" hidden></p>
    </div>
  </div>`;
}

function bind(book, ch) {
  player.onChange = () => {
    const b = $("rplay");
    if (b) {
      b.innerHTML = icon(player.on ? "pause" : "play");
      b.setAttribute("aria-label", player.on ? "Pause" : "Play");
      $("rmsg").textContent = "";
      $("rend").hidden = true;
      applyView();
    }
  };
  player.onEnd = () => {
    if ($("rend")) {
      $("rend").hidden = false;
      $("rtest").focus();
    }
  };
  $("rplay").onclick = toggle;
  $("rstage").onclick = (e) => {
    const word = e.target.closest("[data-w]");
    if (word) {
      moveTo(+word.dataset.w);
    } else if (!isPageView() && !e.target.closest("a,button")) {
      toggle();
    }
  };
  $("rback").onclick = () => moveTo(previousSentence(player.words, player.shown));
  $("rfwd").onclick = () => moveTo(nextSentence(player.words, player.shown));
  $("rslow").onclick = () => changeSpeed(-25);
  $("rfast").onclick = () => changeSpeed(25);
  $("rview").onclick = () => {
    state.settings.view = isPageView() ? "word" : "page";
    settingChanged();
    player.i = player.shown;
    applyView();
    paint();
  };
  $("rcard").onclick = () => {
    if (player.words.length) {
      stop();
      lineCard(book, ch);
    }
  };
  $("rtrack").onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    moveTo(Math.round(((e.clientX - r.left) / r.width) * (player.words.length - 1)));
  };
  $("rtest").onclick = () => testChapter(book, ch);
}

/** Moves to a word. Moving away from the end also puts the "Chapter done" panel away. */
function moveTo(i) {
  $("rend").hidden = true;
  jumpTo(i);
}

/** Shows the word or the page, and names the button after the other one. */
function applyView() {
  const page = isPageView();
  $("reader").classList.toggle("is-page", page);
  const label = page ? "Show one word at a time" : "Show the full page";
  const b = $("rview");
  b.innerHTML = icon(page ? "word" : "page");
  b.setAttribute("aria-label", label);
  b.title = label;
}

function settingChanged() {
  state.dirty.prof = true;
  save();
  queueSync();
}

function changeSpeed(by) {
  state.settings.wpm = Math.max(100, Math.min(1000, state.settings.wpm + by));
  settingChanged();
  $("rwpm").textContent = `${state.settings.wpm} wpm`;
  if (!player.on) {
    paint();
  }
}

async function testChapter(book, ch) {
  const due = () => liveCards().some((c) => c.src === ch.id && isDue(c));
  if (!due()) {
    try {
      await makeChapterCards(book, ch);
    } catch (e) {
      console.warn("test", e);
    }
  }
  if (due()) {
    location.hash = `#study/${book.id}/${ch.id}`;
    return;
  }
  $("rtestmsg").textContent = liveCards().some((c) => c.src === ch.id)
    ? "You have studied this chapter's cards. They come back when they are due."
    : "No clear facts to test here. Make a card from any line with the card button at the top.";
}

function credit(text) {
  const p = $("rattr");
  p.hidden = false;
  p.textContent = `${text.a} `;
  if (/^https:\/\//.test(text.l)) {
    const a = document.createElement("a");
    Object.assign(a, { href: text.l, target: "_blank", rel: "noopener", textContent: "Original section" });
    p.append(a);
  }
}

const KEYS = {
  " ": () => (player.on ? stop() : play()),
  ArrowLeft: () => $("rback").click(),
  ArrowRight: () => $("rfwd").click(),
  ArrowUp: () => $("rfast").click(),
  ArrowDown: () => $("rslow").click(),
  p: () => $("rview").click(),
  c: () => $("rcard").click(),
  Escape: () => (location.hash = `#book/${bookOf(player.id).id}`),
};
document.addEventListener("keydown", (e) => {
  const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  const onButton = e.key === " " && document.activeElement.closest("#rend");
  if (!player.id || !$("reader") || $("layer").firstChild || typing || onButton) {
    return;
  }
  if (KEYS[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    KEYS[e.key]();
  }
});
