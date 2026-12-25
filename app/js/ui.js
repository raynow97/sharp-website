import { NATIVE } from "./config.js";
import { icon } from "./icons.js";
import { state } from "./state.js";
import { $, esc, html } from "./util.js";

/* The frame around every screen, and the small parts that screens share. */
const NAV = [
  ["home", "Home", "home"],
  ["library", "Library", "lib"],
  ["cards", "Flashcards", "cards"],
  ["profile", "Profile", "user"],
];
export function shell(cur, bare) {
  const a = $("app");
  a.classList.toggle("is-bare", !!bare);
  $("tabbar").innerHTML = NAV.map(
    ([h, t, i]) =>
      html`<a
        href="#${h}"
        class="tabbar__item${h === cur ? " is-on" : ""}"
        aria-current="${h === cur ? "page" : "false"}"
        >${icon(i)}<span>${t}</span></a
      >`,
  ).join("");
  $("rail").innerHTML = html`<a class="rail__mark" href="#home" aria-label="Sharp home">S<i>.</i></a>
    <div class="rail__nav">
      ${NAV.map(
        ([h, t, i]) =>
          html`<a
            href="#${h}"
            class="rail__item${h === cur ? " is-on" : ""}"
            aria-current="${h === cur ? "page" : "false"}"
            >${icon(i)}<span>${t === "Flashcards" ? "Cards" : t}</span></a
          >`,
      ).join("")}
    </div>
    <a href="#settings" class="rail__item rail__item--foot${cur === "settings" ? " is-on" : ""}"
      >${icon("sliders")}<span>Settings</span></a
    ><a href="#profile" class="avatar avatar--sm" aria-label="Profile">${esc(initial())}</a>`;
}
export const initial = () =>
  (state.profile.name || state.profile.email || "S").trim().charAt(0).toUpperCase() || "S";
export function view(markup, cls = "") {
  const m = $("main");
  m.innerHTML = html`<div class="view ${cls}">${markup}</div>`;
  window.scrollTo(0, 0);
}
let toastTimer = null;
export function toast(t) {
  let e = $("toast");
  if (!e) {
    e = document.createElement("div");
    e.id = "toast";
    e.className = "toast";
    e.setAttribute("role", "status");
    document.body.appendChild(e);
  }
  e.textContent = t;
  e.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (e.hidden = true), 2800);
}
/** Sends the reader to the paywall. The phone apps have none, so they say which limit was reached. */
export function goUnlock(limit = "This book is not in your plan.") {
  if (NATIVE) {
    toast(limit);
    return;
  }
  location.hash = "#unlock";
}
export const progressBar = (p, cls = "") =>
  html`<div class="bar ${cls}"><i style="width:${Math.round(p * 100)}%"></i></div>`;
export function progressRing(p, sz = 28) {
  const r = sz / 2 - 2;
  const c = 2 * Math.PI * r;
  return html`<svg class="ring" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}" aria-hidden="true">
    <circle class="ring__track" cx="${sz / 2}" cy="${sz / 2}" r="${r}" />
    ${
      p > 0.005
        ? html`<circle
            class="ring__fill"
            cx="${sz / 2}"
            cy="${sz / 2}"
            r="${r}"
            stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}"
            transform="rotate(-90 ${sz / 2} ${sz / 2})"
          />`
        : ""
    }
  </svg>`;
}
export function hello() {
  const h = new Date().getHours();
  return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
export const dateLabel = () =>
  new Date().toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });

export function segmented(name, opts, val) {
  return html`<div class="seg" role="radiogroup" data-seg="${name}">
    ${opts
      .map(
        ([v, t]) =>
          html`<button
            class="seg__opt${String(v) === String(val) ? " is-on" : ""}"
            role="radio"
            aria-checked="${String(v) === String(val)}"
            data-v="${v}"
          >
            ${t}
          </button>`,
      )
      .join("")}
  </div>`;
}
export function stepper(name, val, unit) {
  return html`<div class="stepper" data-step="${name}">
    <button class="stepper__btn" data-d="-1" aria-label="Less">${icon("minus")}</button
    ><span class="stepper__val">${val} ${unit}</span
    ><button class="stepper__btn" data-d="1" aria-label="More">${icon("plus")}</button>
  </div>`;
}
/** Opens a dialog. Escape, Cancel (data-close) and a click outside close it. Returns the close function. */
export function openDialog(label, body) {
  const layer = $("layer");
  const before = document.activeElement;
  layer.innerHTML = html`<div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(label)}">
    <div class="card">${body}</div>
  </div>`;
  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    layer.innerHTML = "";
    if (before && before.isConnected) {
      before.focus();
    }
  };
  const onKey = (e) => {
    if (!layer.firstChild) {
      document.removeEventListener("keydown", onKey, true); // the router cleared the layer
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      const stops = [...layer.querySelectorAll("a[href],button:not(:disabled),input,textarea")];
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
      }
    }
  };
  document.addEventListener("keydown", onKey, true);
  layer.firstChild.onclick = (e) => {
    if (e.target === layer.firstChild || e.target.closest("[data-close]")) {
      close();
    }
  };
  const first = layer.querySelector("[data-close]");
  if (first) {
    first.focus();
  }
  return close;
}

export function confirmBox(title, text, yes, fn) {
  const close = openDialog(
    title,
    html`<h2 class="title">${esc(title)}</h2>
      <p class="sub">${esc(text)}</p>
      <div class="grid-2">
        <button class="btn btn--ghost" data-close>Cancel</button>
        <button class="btn btn--primary" id="dyes">${esc(yes)}</button>
      </div>`,
  );
  $("dyes").onclick = () => {
    close();
    fn();
  };
}
