import { bookOf, books, canOpen, isPaid } from "../books.js";
import { FREE } from "../config.js";
import { BLANK } from "../facts.js";
import {
  addCard,
  cardsFull,
  clozeHtml,
  deleteCard,
  dueCards,
  grade,
  isDue,
  liveCards,
  makeBookCards,
} from "../flashcards.js";
import { icon } from "../icons.js";
import { state } from "../state.js";
import { goUnlock, progressBar, shell, toast, view } from "../ui.js";
import { $, esc, html, pad2 } from "../util.js";

export function cardsView() {
  shell("cards");
  const all = liveCards();
  const decks = {};
  const lb = state.last && bookOf(state.last);
  const src = lb && canOpen(lb) ? lb : books["phy-11"];
  for (const c of all) {
    const d = (decks[c.deck] ||= { n: 0, due: 0, nw: 0 });
    d.n++;
    d.due += isDue(c) ? 1 : 0;
    d.nw += c.reps === 0 ? 1 : 0;
  }
  const due = dueCards().length;
  const ks = Object.keys(decks);
  view(
    html`<header class="head">
        <h1 class="display">Flashcards</h1>
        <span class="label">${ks.length}${ks.length === 1 ? " deck" : " decks"}</span>
      </header>
      ${
        all.length
          ? html`<div class="card crop duehero">
              <div class="due__num">
                <span class="num num--xl">${due}</span><span class="streak__unit">due<br />today</span>
              </div>
              ${
                due
                  ? html`<a class="btn btn--primary" href="#study/all">Study all</a>`
                  : html`<span class="label">All done</span>`
              }
            </div>`
          : ""
      }${
        ks.length
          ? html`<ul class="list card rows">
              ${ks
                .map((k, i) => {
                  const b = books[k];
                  const d = decks[k];
                  return html`<li>
                    <a class="deck__row" href="#deck/${esc(k)}"
                      ><span class="list__idx label">D${pad2(i + 1)}</span
                      ><span class="list__body"
                        ><span class="list__title">${esc(b ? b.t : "Upload on another device")}</span
                        ><span class="list__sub">${d.n} cards</span></span
                      ><span class="deck__counts"
                        ><span class="deck__due${d.due ? "" : " is-zero"}"><b>${d.due}</b> due</span
                        ><span><b>${d.nw}</b> new</span></span
                      ></a
                    >
                  </li>`;
                })
                .join("")}
            </ul>`
          : html`<div class="card crop stack-12">
              <span class="label">No cards yet</span>
              <p class="sub">
                Sharp turns a book's key facts into fill-in-the-blank cards. You can also make cards from any
                book or upload.
              </p>
              ${
                src
                  ? html`<button class="btn btn--primary btn--block" id="mk">
                      ${icon("cards")}Make cards from ${esc(src.t)}
                    </button>`
                  : ""
              }<a class="btn btn--ghost btn--block" href="#library">Pick a book</a>
              <p class="sub" id="gmsg" role="status"></p>
            </div>`
      }
      <p class="sub">
        Cards are made from your own books and uploads.
        ${isPaid() ? "" : `Free accounts keep ${FREE.cards} cards. `}Press Got it to see a card again in a few
        days, or Again to see it later today.
      </p>`,
  );
  const mk = $("mk");
  if (mk) {
    mk.onclick = async () => {
      mk.disabled = true;
      const status = $("gmsg");
      const n = await makeBookCards(src, (t) => (status.textContent = t));
      if (!status.isConnected) {
        return; // the reader moved on
      }
      mk.disabled = false;
      if (n) {
        location.hash = `#deck/${src.id}`;
      } else {
        status.textContent = "No clear facts found in this book. Try another one.";
      }
    };
  }
}

export function deckView(id) {
  shell("cards");
  const b = books[id];
  const cs = liveCards()
    .filter((c) => c.deck === id)
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const due = cs.filter((c) => isDue(c)).length;
  view(
    html`<div class="topbar topbar--nav">
        <a class="iconbtn" href="#cards" aria-label="Back">${icon("back")}</a><span class="label">Deck</span
        ><span class="iconbtn-spacer"></span>
      </div>
      <header class="bookhead">
        <div class="stack-8">
          <h1 class="display">${esc(b ? b.t : "Upload on another device")}</h1>
          <p class="sub">${cs.length} cards · ${due} due today</p>
        </div>
      </header>
      <div class="grid-2">
        ${
          due
            ? html`<a class="btn btn--primary" href="#study/${esc(id)}">Study ${due}</a>`
            : html`<button class="btn btn--primary" disabled>Nothing due</button>`
        }${b ? html`<a class="btn btn--ghost" href="#book/${esc(id)}">Open book</a>` : html`<span></span>`}
      </div>
      <ul class="cardlist card">
        ${
          cs.length
            ? cs
                .map(
                  (c) =>
                    html`<li>
                      <p>
                        ${clozeHtml(c.q, c.a)}<br /><span class="label"
                          >${isDue(c) ? "Due today" : `Next ${esc(c.due)}`}</span
                        >
                      </p>
                      <button class="iconbtn" data-del="${esc(c.id)}" aria-label="Delete card">
                        ${icon("trash", "ic--dim")}
                      </button>
                    </li>`,
                )
                .join("")
            : html`<li class="sub">No cards in this deck.</li>`
        }
      </ul>`,
  );
  const f = document.createElement("form");
  f.className = "card stack-12";
  f.id = "addc";
  f.innerHTML = html`<span class="label">Add a card</span>
    <div class="field">
      <label class="label" for="cq">Question</label
      ><input id="cq" type="text" maxlength="300" placeholder="The SI unit of charge is ____." required />
    </div>
    <div class="field">
      <label class="label" for="ca">Answer</label
      ><input id="ca" type="text" maxlength="120" placeholder="coulomb" required />
    </div>
    <p class="sub sub--sm">
      Write ____ where the answer goes. If you leave it out, the blank goes at the end.
    </p>
    <button class="btn btn--primary">Add card</button>`;
  $("main").firstChild.appendChild(f);
  f.onsubmit = (e) => {
    e.preventDefault();
    let q = $("cq").value.trim();
    const a = $("ca").value.trim();
    if (!q || !a) {
      return;
    }
    if (cardsFull()) {
      goUnlock(`Your plan keeps ${FREE.cards} flashcards. Delete some to add more.`);
      return;
    }
    if (!q.includes(BLANK)) {
      q = `${q} ${BLANK}`;
    }
    if (!addCard({ deck: id, q, a })) {
      toast("You already have this card");
      return;
    }
    toast("Card added");
    deckView(id);
  };
  $("main").onclick = (e) => {
    const d = e.target.closest("[data-del]");
    if (!d) {
      return;
    }
    deleteCard(d.dataset.del);
    d.closest("li").remove();
    toast("Card deleted");
  };
}

/** Studies the cards that are due: all of them, one deck, or one chapter of a deck. */
export function studyView(deck, chapterId) {
  shell("cards", true);
  const queue = shuffle(
    dueCards().filter((c) => (deck === "all" || c.deck === deck) && (!chapterId || c.src === chapterId)),
  );
  const back = chapterId ? `#book/${esc(deck)}` : "#cards";
  const total = queue.length;
  let done = 0;
  let flipped = false;
  const draw = () => {
    const c = queue[0];
    if (!c) {
      view(
        html`<div class="topbar topbar--nav">
            <a class="iconbtn" href="${back}" aria-label="Close">${icon("x")}</a
            ><span class="label">Done</span><span class="iconbtn-spacer"></span>
          </div>
          <div class="card crop center" style="padding:48px 24px">
            ${icon("check")}
            <h1 class="title--lg">${total ? `All ${total} cards done` : "Nothing due"}</h1>
            <p class="sub">Cards you know come back later. Cards you missed come back sooner.</p>
            <a class="btn btn--primary" href="${chapterId ? back : "#home"}"
              >${chapterId ? "Back to book" : "Home"}</a
            >
          </div>`,
        "view--narrow",
      );
      return;
    }
    const b = books[c.deck];
    view(
      html`<div class="topbar topbar--nav">
          <a class="iconbtn" href="${back}" aria-label="Close">${icon("x")}</a
          ><span class="label">${Math.min(done + 1, total)} / ${total}</span
          ><span class="iconbtn-spacer"></span>
        </div>
        ${progressBar(done / Math.max(1, total))}
        <div class="card crop study__card" id="sc" role="button" tabindex="0" aria-label="Show answer">
          <div class="card__head">
            <span class="label">${flipped ? "Answer" : "Question"}</span
            ><span class="label">${esc(b ? b.t : "")}</span>
          </div>
          <p class="study__q">${clozeHtml(c.q, flipped ? c.a : null)}</p>
          ${flipped ? "" : html`<p class="study__hint label">Tap to show</p>`}
        </div>
        <div class="study__actions${flipped ? "" : " is-idle"}">
          <button class="btn btn--ghost" id="again" ${flipped ? "" : " disabled"}>Again <kbd>1</kbd></button
          ><button class="btn btn--primary" id="got" ${flipped ? "" : " disabled"}>
            Got it <kbd>2</kbd>
          </button>
        </div>`,
      "view--narrow",
    );
    const flip = () => {
      if (!flipped) {
        flipped = true;
        draw();
      }
    };
    $("sc").onclick = flip;
    $("again").onclick = () => {
      grade(c, false);
      queue.push(queue.shift());
      flipped = false;
      draw();
    };
    $("got").onclick = () => {
      grade(c, true);
      queue.shift();
      done++;
      flipped = false;
      draw();
    };
  };
  draw();
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [list[i], list[k]] = [list[k], list[i]];
  }
  return list;
}

/* Space or Enter turns the card over. Then 1 is Again and 2, Space or Enter is Got it. */
document.addEventListener("keydown", (e) => {
  const card = $("sc");
  if (!card || e.repeat || (document.activeElement.closest("a,button") && /^( |Enter)$/.test(e.key))) {
    return;
  }
  const flipped = !$("got").disabled;
  const target = !flipped ? card : e.key === "1" ? $("again") : $("got");
  if (/^( |Enter)$/.test(e.key) || (flipped && /^[12]$/.test(e.key))) {
    e.preventDefault();
    target.click();
  }
});
