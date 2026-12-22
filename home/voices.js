/* Student videos from testimonials/index.json. While the list is empty the placeholders stay. */
import { $, esc, html } from "../shared/dom.js";

fetch("/testimonials/index.json", { cache: "no-cache" })
  .then((r) => (r.ok ? r.json() : []))
  .then((L) => {
    L = (Array.isArray(L) ? L : []).filter((v) => v && v.src);
    if (!L.length) {
      return;
    }
    const ask = $("tmAsk");
    if (ask) {
      ask.hidden = true;
    }
    const tm = $("tm");
    tm.innerHTML = L.map(
      (v) =>
        html`<figure>
          <video
            src="${esc(v.src)}"
            ${v.poster ? `poster="${esc(v.poster)}"` : ""}
            controls
            playsinline
            preload="none"
          ></video>
          <figcaption>${esc(v.name)}${v.role ? html`<span>${esc(v.role)}</span>` : ""}</figcaption>
        </figure>`,
    ).join("");
    tm.addEventListener(
      "play",
      (ev) =>
        tm.querySelectorAll("video").forEach((x) => {
          if (x !== ev.target) {
            x.pause();
          }
        }),
      true,
    );
    document
      .querySelectorAll(".tmnav button")
      .forEach(
        (b) =>
          (b.onclick = () => tm.scrollBy({ left: +b.dataset.d * tm.clientWidth * 0.8, behavior: "smooth" })),
      );
  })
  .catch(() => {}); // the placeholders stay
