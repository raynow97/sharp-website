/* The flashcard store: making, saving, grading and showing cards. */
import { day, touchDay } from "./activity.js";
import { canOpen, chapter, isPaid } from "./books.js";
import { FREE } from "./config.js";
import { BLANK, findFacts } from "./facts.js";
import { save, state } from "./state.js";
import { queueSync } from "./sync.js";
import { addDays, dateKey, esc, hash, html, now } from "./util.js";

export const liveCards = () => Object.values(state.cards).filter((c) => !c.del);
export const isDue = (c) => c.due <= dateKey();
export const dueCards = () => liveCards().filter(isDue);
export const cardsFull = () => !isPaid() && liveCards().length >= FREE.cards;

function store(card) {
  state.cards[card.id] = card;
  state.dirty.c[card.id] = 1;
}

/** Adds one card. Its id comes from the deck and question, so the same card is never added twice. */
export function addCard({ deck, src = "", q, a }) {
  const id = hash(`${deck}|${q}`);
  const old = state.cards[id];
  if (old && !old.del) {
    return false;
  }
  store({ id, deck, src, q, a, due: dateKey(), ivl: 0, reps: 0, at: now() });
  save();
  queueSync();
  return true;
}

export function deleteCard(id) {
  const card = state.cards[id];
  if (card) {
    store({ ...card, del: true, at: now() });
    save();
    queueSync();
  }
}

/** Makes cards from one chapter. Cards the reader deleted stay deleted. Returns how many are new. */
export async function makeChapterCards(book, ch) {
  const { x } = await chapter(ch.id);
  let made = 0;
  for (const { q, a } of findFacts(x)) {
    if (cardsFull()) {
      break;
    }
    if (!state.cards[hash(`${book.id}|${q}`)] && addCard({ deck: book.id, src: ch.id, q, a })) {
      made++;
    }
  }
  return made;
}

export async function makeBookCards(book, onStatus = () => {}) {
  let made = 0;
  for (let k = 0; canOpen(book) && k < book.ch.length && !cardsFull(); k++) {
    onStatus(`Reading chapter ${k + 1} of ${book.ch.length}...`);
    try {
      made += await makeChapterCards(book, book.ch[k]);
    } catch (e) {
      console.warn("cards", book.ch[k].id, e); // one chapter that will not open does not stop the rest
    }
  }
  return made;
}

export function grade(c, ok) {
  const t = dateKey();
  if (ok) {
    c.ivl = c.ivl < 1 ? 1 : c.ivl < 3 ? 3 : Math.round(c.ivl * 2.5);
    c.reps++;
    c.due = addDays(t, c.ivl);
  } else {
    c.ivl = 0;
    c.due = t;
  }
  c.at = now();
  state.dirty.c[c.id] = 1;
  day().c++;
  touchDay();
}
export const clozeHtml = (q, a) =>
  esc(q).replace(
    BLANK,
    a == null
      ? html`<span class="cloze" aria-label="blank"></span>`
      : html`<span class="cloze cloze--a">${esc(a)}</span>`,
  );
