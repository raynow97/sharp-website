import { stats } from "../activity.js";
import { ONLINE } from "../config.js";
import { icon } from "../icons.js";
import { planNow } from "../plan.js";
import { save, state } from "../state.js";
import { queueSync } from "../sync.js";
import { initial, shell, toast, view } from "../ui.js";
import { $, esc, formatNumber, html } from "../util.js";

export function profileView() {
  shell("profile");
  const st = stats();
  view(
    html`<div class="topbar">
        <span class="label">Profile</span
        ><a class="iconbtn" href="#settings" aria-label="Settings">${icon("sliders")}</a>
      </div>
      <div class="profile__id">
        <span class="avatar avatar--lg">${esc(initial())}</span>
        <div class="stack-4">
          <h1 class="title--lg">${esc(state.profile.name || "Your name")}</h1>
          ${planNow().pro ? html`<span class="tag tag--plan">Pro</span>` : ""}
          <span class="label">${esc(state.profile.email || (ONLINE ? "" : "On this device"))}</span>
        </div>
      </div>
      <div class="field">
        <label class="label" for="pn">Name</label
        ><input
          id="pn"
          type="text"
          maxlength="80"
          autocomplete="name"
          value="${esc(state.profile.name)}"
          placeholder="Aarav Mehta"
        />
      </div>
      <div class="field">
        <label class="label" for="ps">Social link</label>
        <div class="field__wrap">
          ${icon("link")}<input
            id="ps"
            type="url"
            maxlength="200"
            inputmode="url"
            value="${esc(state.profile.social)}"
            placeholder="instagram.com/yourname"
          />
        </div>
      </div>
      <p class="err" id="perr"></p>
      <div class="card rows">
        <div class="row">
          <span class="row__k">Words read</span><span class="row__v">${formatNumber(st.w)}</span>
        </div>
        <div class="row"><span class="row__k">Hours</span><span class="row__v">${st.h.toFixed(1)}</span></div>
        <div class="row">
          <span class="row__k">Best streak</span
          ><span class="row__v">${st.best}${st.best === 1 ? " day" : " days"}</span>
        </div>
        <div class="row"><span class="row__k">Books finished</span><span class="row__v">${st.fin}</span></div>
      </div>
      <ul class="list list--nav">
        <li>
          <a class="list__item" href="#settings"
            >${icon("sliders")}<span class="list__body"><span class="list__title">Settings</span></span
            >${icon("next", "ic--dim")}</a
          >
        </li>
        <li>
          <a class="list__item" href="#account"
            >${icon("lock")}<span class="list__body"><span class="list__title">Account</span></span
            >${icon("next", "ic--dim")}</a
          >
        </li>
      </ul>`,
    "view--narrow",
  );
  const upd = () => {
    const n = $("pn").value.trim();
    const s = $("ps").value.trim();
    let ok = true;
    if (s && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(s)) {
      $("perr").textContent = "Enter a web address, like instagram.com/yourname.";
      ok = false;
    } else {
      $("perr").textContent = "";
    }
    if (!ok) {
      return;
    }
    state.profile.name = n;
    state.profile.social = s ? (/^https?:\/\//.test(s) ? s : `https://${s}`) : "";
    state.dirty.prof = true;
    save();
    queueSync();
  };
  $("pn").addEventListener("change", () => {
    upd();
    toast("Saved");
  });
  $("ps").addEventListener("change", () => {
    upd();
    if (!$("perr").textContent) {
      toast("Saved");
    }
  });
}

export function missingView() {
  shell("home");
  view(
    html`<div class="empty">This page is not here. It may be an upload from another device.</div>
      <a class="btn btn--ghost" href="#home">Home</a>`,
    "view--narrow",
  );
}
