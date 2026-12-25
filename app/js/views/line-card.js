/* Turns the line on screen into a flashcard: the reader taps the words to hide. */
import { FREE } from "../config.js";
import { addCard, cardsFull } from "../flashcards.js";
import { BLANK } from "../facts.js";
import { player } from "../player.js";
import { goUnlock, openDialog, toast } from "../ui.js";
import { $, esc, html } from "../util.js";
import { sentenceEnd, sentenceStart } from "../../../shared/pacing.js";

const MAX_WORDS = 45; // a card must stay short enough to read at a glance

export function lineCard(book, ch) {
  if (cardsFull()) {
    goUnlock(`Your plan keeps ${FREE.cards} flashcards. Delete some to add more.`);
    return;
  }
  const { words, shown } = player;
  const start = Math.max(sentenceStart(words, shown), shown - MAX_WORDS + 10);
  const line = words.slice(start, Math.min(sentenceEnd(words, shown), start + MAX_WORDS));
  let from = shown - start;
  let to = from;

  const close = openDialog(
    "Make a flashcard",
    html`<h2 class="title">Make a flashcard</h2>
      <p class="sub">Tap the word to hide. Tap the word beside it to hide both.</p>
      <p class="linecard" id="lcwords">
        ${line.map((w, k) => html`<button type="button" data-k="${k}">${esc(w)}</button>`).join(" ")}
      </p>
      <div class="grid-2">
        <button class="btn btn--ghost" data-close>Cancel</button>
        <button class="btn btn--primary" id="lcsave">Save card</button>
      </div>`,
  );
  const paint = () =>
    [...$("lcwords").children].forEach((b, k) => b.setAttribute("aria-pressed", k >= from && k <= to));
  paint();
  $("lcwords").onclick = (e) => {
    const b = e.target.closest("[data-k]");
    if (!b) {
      return;
    }
    const k = +b.dataset.k;
    if (k === from - 1) {
      from = k;
    } else if (k === to + 1) {
      to = k;
    } else {
      from = to = k;
    }
    paint();
  };
  $("lcsave").onclick = () => {
    const card = blankOut(line, from, to);
    close();
    toast(addCard({ deck: book.id, src: ch.id, ...card }) ? "Card saved" : "You already have this card");
  };
}

/** Hides words from..to, but leaves the punctuation around them in the question. */
export function blankOut(line, from, to) {
  const hidden = line.slice(from, to + 1).join(" ");
  const [, before, a, after] = hidden.match(/^([("'“‘[]*)(.*?)([.,;:!?)"'”’\]]*)$/);
  const q = [...line.slice(0, from), before + BLANK + after, ...line.slice(to + 1)].join(" ");
  return { q: q.slice(0, 400), a: (a || hidden).slice(0, 200) };
}
