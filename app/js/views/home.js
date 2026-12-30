import { bestStreak, day, streak } from "../activity.js";
import { bookOf, chapterProgress, libraryIndex } from "../books.js";
import { dueCards, liveCards } from "../flashcards.js";
import { NATIVE } from "../config.js";
import { icon } from "../icons.js";
import { planNotice } from "../plan.js";
import { bindSearch, courseChips, onCourse, searchBox, shelves, weekStrip } from "../shelves.js";
import { state } from "../state.js";
import { dateLabel, hello, initial, progressBar, shell, view } from "../ui.js";
import { $, esc, pad2, html } from "../util.js";

export function homeView() {
  shell("home");
  const last = state.last && bookOf(state.last);
  const lc = last && last.ch.find((c) => c.id === state.last);
  const due = dueCards().length;
  const st = streak();
  const best = bestStreak();
  const decks = new Set(liveCards().map((c) => c.deck)).size;
  const cont = lc
    ? html`<div class="card crop continue">
        <div class="card__head">
          <span class="label">Continue reading</span
          ><span class="label">${esc(last.up ? "U" : last.s.charAt(0))}${pad2(lc.n)}</span>
        </div>
        <div class="stack-4">
          <h2 class="title">${esc(lc.t)}</h2>
          <p class="sub">${esc(last.t)}${last.up ? "" : `, chapter ${lc.n}`}</p>
        </div>
        <div class="continue__prog">
          ${progressBar(chapterProgress(lc))}
          <div class="meta">
            <span class="label label--ink">${Math.round(chapterProgress(lc) * 100)}%</span
            ><span class="label"
              >${Math.max(1, Math.round((lc.w * (1 - chapterProgress(lc))) / state.settings.wpm))} min
              left</span
            >
          </div>
        </div>
        <a class="btn btn--primary btn--block" href="#read/${esc(lc.id)}">${icon("play")}Resume reading</a>
      </div>`
    : html`<div class="card crop continue">
        <span class="label">Start here</span>
        <h2 class="title">Pick a chapter. Sharp shows it one word at a time.</h2>
        <p class="sub">Your place is saved, so you can stop any time.</p>
        <a class="btn btn--primary btn--block" href="#book/phy-11">${icon("play")}Open Physics Class 11</a>
      </div>`;
  const notice = planNotice();
  view(
    html`<header class="head">
        <div class="stack-4">
          <span class="label">${esc(dateLabel())}</span>
          <h1 class="title">
            ${hello()}${state.profile.name ? `, ${esc(state.profile.name.split(" ")[0])}` : ""}
          </h1>
        </div>
        <a class="avatar" href="#profile" aria-label="Profile">${esc(initial())}</a>
      </header>
      ${
        notice
          ? html`<div class="banner" id="plannote">
              <span>${notice}</span>${NATIVE ? "" : html`<a class="textlink" href="#unlock">Renew</a>`}
            </div>`
          : ""
      }${searchBox()}
      <div id="homeBody" class="stack-16" style="gap:var(--s6)">
        <div class="grid-home">
          ${cont}<a class="card" href="#cards" style="justify-content:space-between"
            ><div class="card__head">
              <span class="label">Streak</span><span class="label">Best ${best}</span>
            </div>
            <div class="streak__num">
              ${icon("flame", st ? "ic--focus" : "ic--dim")}<span class="num">${st}</span
              ><span class="streak__unit">day<br />streak</span>
            </div>
            ${weekStrip()}
            <div class="stack-4">
              ${progressBar(Math.min(1, day().s / 60 / state.settings.goal))}<span class="label"
                >${Math.floor(day().s / 60)} / ${state.settings.goal} min</span
              >
            </div></a
          ><a class="card" href="${due ? "#study/all" : "#cards"}" style="justify-content:space-between"
            ><div class="card__head">
              <span class="label">Cards</span
              ><span class="label">${decks}${decks === 1 ? " deck" : " decks"}</span>
            </div>
            <div class="due__num">
              <span class="num">${due}</span><span class="streak__unit">cards<br />due</span>
            </div>
            <span class="btn btn--ghost btn--block"
              >${due ? "Study cards" : decks ? "All done today" : "Make cards"}</span
            ></a
          >
        </div>
        ${courseChips()}
        <div id="shelves" class="stack-16" style="gap:var(--s6)">
          ${libraryIndex ? shelves() : html`<p class="sub">Loading the library...</p>`}
        </div>
      </div>`,
  );
  bindSearch();
  onCourse(() => ($("shelves").innerHTML = shelves()));
}
