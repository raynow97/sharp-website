/* Plays a chapter: word by word, or as a page with a moving highlight. The reader view owns the buttons. */
import { day, touchDay } from "./activity.js";
import { state } from "./state.js";
import { $, esc, html, now } from "./util.js";
import { focusIndex, paragraphs, pauseFactor } from "../../shared/pacing.js";

const SAVE_EVERY = 4000;
const CONTEXT_WORDS = 7;

export const player = {
  id: "", // item on screen, "" when the reader is closed
  words: [],
  weights: [], // weights[i]: pause units from word i to the end
  i: 0, // next word to show
  shown: 0, // word on screen now
  on: false,
  timer: null,
  lastTick: 0,
  lastSave: 0,
  spans: null, // page view: one element per word
  lit: [],
  onChange: () => {}, // play or pause
  onEnd: () => {},
};

const perFlash = () => state.settings.chunk || 1;
const flashFactor = () => (perFlash() > 1 ? 0.8 : 1);
export const isPageView = () => state.settings.view === "page";

export function open(id, words, at) {
  Object.assign(player, { id, words, i: at, shown: at, spans: null, lit: [] });
  player.weights = new Array(words.length + 1).fill(0);
  for (let k = words.length - 1; k >= 0; k--) {
    player.weights[k] = player.weights[k + 1] + pauseFactor(words[k]);
  }
}

export function close() {
  stop();
  Object.assign(player, { id: "", words: [], spans: null, lit: [] });
}

/* ---------- painting ---------- */
export function paint() {
  const { words, i } = player;
  if (!words.length || !$("reader")) {
    return;
  }
  player.shown = i;
  const flash = words.slice(i, i + perFlash());
  if (isPageView()) {
    paintPage(i, flash.length);
  } else {
    paintWord(i, flash);
  }
  const percent = words.length > 1 ? Math.round((i / (words.length - 1)) * 100) : 0;
  $("rbar").style.width = `${percent}%`;
  $("rpct").textContent = `${percent}%`;
  const secs = (player.weights[i] * 60 * flashFactor()) / state.settings.wpm;
  $("rleft").textContent =
    secs < 60 ? `${Math.max(5, Math.round(secs / 5) * 5)} sec left` : `${Math.round(secs / 60)} min left`;
}

function paintWord(i, flash) {
  const [left, focus, right] = $("rw").children;
  const text = flash.join(" ");
  const at = focusIndex(text.length);
  const single = perFlash() === 1;
  left.textContent = single ? text.slice(0, at) : "";
  focus.textContent = single ? text.charAt(at) : text;
  right.textContent = single ? text.slice(at + 1) : "";
  const before = player.words.slice(Math.max(0, i - CONTEXT_WORDS), i).join(" ");
  const after = player.words.slice(i + flash.length, i + flash.length + CONTEXT_WORDS).join(" ");
  $("rctx").innerHTML = html`${esc(before)} <b>${esc(text)}</b> ${esc(after)}`;
}

function paintPage(i, count) {
  const page = $("rpage");
  if (!player.spans) {
    page.innerHTML = paragraphs(player.words)
      .map(([a, b]) => {
        const words = player.words.slice(a, b).map((w, k) => html`<span data-w="${a + k}">${esc(w)}</span>`);
        return html`<p>${words.join(" ")}</p>`;
      })
      .join("");
    player.spans = page.querySelectorAll("span");
  }
  player.lit.forEach((s) => s.classList.remove("is-lit"));
  player.lit = [...player.spans].slice(i, i + count);
  player.lit.forEach((s) => s.classList.add("is-lit"));
  // Keep the lit line in the upper middle of the page.
  const box = page.getBoundingClientRect();
  const y = player.lit[0].getBoundingClientRect().top - box.top;
  if (y < box.height * 0.15 || y > box.height * 0.6) {
    const smooth = Math.abs(y) < box.height && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    page.scrollBy({ top: y - box.height * 0.3, behavior: smooth ? "smooth" : "auto" });
  }
}

/* ---------- playing ---------- */
function tick() {
  if (!player.on) {
    return;
  }
  const t = now();
  const today = day();
  today.s += Math.min(3000, t - player.lastTick) / 1000;
  player.lastTick = t;
  paint();
  const n = perFlash();
  const flash = player.words.slice(player.i, player.i + n);
  today.w += flash.length;
  const wait = ((Math.max(...flash.map(pauseFactor)) * 60000) / state.settings.wpm) * n * flashFactor();
  if (player.i + n >= player.words.length) {
    player.i = player.words.length - 1;
    player.timer = setTimeout(finish, wait); // the last word gets its time too
    return;
  }
  player.i += n;
  if (t - player.lastSave > SAVE_EVERY) {
    savePosition();
  }
  player.timer = setTimeout(tick, wait);
}

function finish() {
  stop();
  player.onEnd();
}

export function play() {
  if (!player.words.length || player.on) {
    return;
  }
  if (player.i >= player.words.length - 1) {
    player.i = 0;
  }
  player.on = true;
  player.lastTick = now();
  keepAwake(true);
  player.onChange();
  tick();
}

export function stop() {
  if (!player.on) {
    return;
  }
  player.on = false;
  clearTimeout(player.timer);
  keepAwake(false);
  player.onChange();
  savePosition();
}

export const toggle = () => (player.on ? stop() : play());

export function jumpTo(i) {
  if (!player.words.length) {
    return;
  }
  player.i = Math.max(0, Math.min(player.words.length - 1, i));
  paint();
  savePosition();
}

export function savePosition() {
  if (!player.id) {
    return;
  }
  player.lastSave = now();
  state.progress[player.id] = { p: player.i, n: player.words.length, at: now() };
  state.dirty.p[player.id] = 1;
  state.last = player.id;
  touchDay();
}

/* A phone would dim its screen while Sharp plays, because nobody touches it. */
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on) {
      wakeLock = await navigator.wakeLock.request("screen");
      if (!player.on) {
        await wakeLock.release();
      }
    } else if (wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) {
    // not supported, or the battery saver said no
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && player.on) {
    keepAwake(true); // the browser drops the lock when the page is hidden
  }
});
