import { canInstall, install, isInstalled, whenInstallable } from "../offline.js";
import { icon } from "../icons.js";
import { save, state } from "../state.js";
import { queueSync } from "../sync.js";
import { setTheme } from "../theme.js";
import { segmented, shell, stepper, view } from "../ui.js";
import { $, html } from "../util.js";

export function settingsView() {
  shell("settings");
  const s = state.settings;
  view(
    html`<div class="topbar topbar--nav">
        <a class="iconbtn" href="#profile" aria-label="Back">${icon("back")}</a
        ><span class="label">Settings</span><span class="iconbtn-spacer"></span>
      </div>
      <h1 class="display">Settings</h1>
      <div class="stack-8">
        <span class="label">Appearance</span>
        <div class="card card--inset rows">
          <div class="row row--ctl">
            <span class="row__k">Theme</span>${segmented(
              "theme",
              [
                ["system", "System"],
                ["light", "Light"],
                ["dark", "Dark"],
              ],
              s.theme,
            )}
          </div>
          <div class="row row--ctl">
            <span class="row__k">Word size</span>${segmented(
              "font",
              [
                ["S", "S"],
                ["M", "M"],
                ["L", "L"],
              ],
              s.font,
            )}
          </div>
        </div>
      </div>
      <div class="stack-8">
        <span class="label">Reading</span>
        <div class="card card--inset rows">
          <div class="row row--ctl">
            <span class="row__k">Default speed</span>${stepper("wpm", s.wpm, "wpm")}
          </div>
          <div class="row row--ctl">
            <span class="row__k">Read as</span>${segmented(
              "view",
              [
                ["word", "Words"],
                ["page", "Page"],
              ],
              s.view,
            )}
          </div>
          <div class="row row--ctl">
            <span class="row__k">Words per flash</span>${segmented(
              "chunk",
              [
                [1, "1"],
                [2, "2"],
                [3, "3"],
              ],
              s.chunk,
            )}
          </div>
        </div>
      </div>
      <div class="stack-8">
        <span class="label">Daily</span>
        <div class="card card--inset rows">
          <div class="row row--ctl">
            <span class="row__k">Daily goal</span>${stepper("goal", s.goal, "min")}
          </div>
        </div>
        <p class="sub sub--sm">
          A day counts toward your streak after one minute of reading or five flashcards.
        </p>
      </div>
      <div id="installbox"></div>`,
    "view--narrow",
  );
  installBox();
  whenInstallable(installBox);
  $("main").onclick = (e) => {
    const o = e.target.closest(".seg__opt");
    if (o) {
      const k = o.closest("[data-seg]").dataset.seg;
      const v = o.dataset.v;
      s[k] = k === "chunk" ? +v : v;
      if (k === "theme") {
        setTheme();
      }
      state.dirty.prof = true;
      save();
      queueSync();
      settingsView();
      return;
    }
    const b = e.target.closest(".stepper__btn");
    if (b) {
      const k = b.closest("[data-step]").dataset.step;
      const d = +b.dataset.d;
      if (k === "wpm") {
        s.wpm = Math.max(100, Math.min(1000, s.wpm + 25 * d));
      } else {
        s.goal = Math.max(5, Math.min(180, s.goal + 5 * d));
      }
      state.dirty.prof = true;
      save();
      queueSync();
      b.parentNode.querySelector(".stepper__val").textContent =
        k === "wpm" ? `${s.wpm} wpm` : `${s.goal} min`;
    }
  };
}

function installBox() {
  const box = $("installbox");
  if (!box || isInstalled()) {
    return;
  }
  const iphone = /iPhone|iPad/.test(navigator.userAgent);
  if (!canInstall() && !iphone) {
    return; // this browser has its own install button, or none
  }
  box.innerHTML = html`<div class="stack-8">
    <span class="label">This device</span>
    <div class="card stack-12">
      <p class="sub">Add Sharp to your home screen. It opens like an app and reads with no internet.</p>
      ${
        canInstall()
          ? html`<button class="btn btn--ghost btn--block" id="install">Add to home screen</button>`
          : html`<p class="sub">In Safari, press Share, then Add to Home Screen.</p>`
      }
    </div>
  </div>`;
  if ($("install")) {
    $("install").onclick = async () => {
      box.innerHTML = "";
      await install();
    };
  }
}
