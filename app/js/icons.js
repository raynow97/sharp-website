import { html } from "./util.js";
/* ---------- icons ---------- */
const ICON_PATHS = {
  page: '<path d="M5 6h14M5 10h14M5 14h14M5 18h8"/>',
  word: '<path d="M12 4v3M12 17v3M5 12h3M16 12h3"/><circle cx="12" cy="12" r="1.5"/>',
  home: html`<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />`,
  lib: html`<path d="M5 4v16M9.5 4v16M14 5l4.5 15" /><path d="M3 20h18" />`,
  cards: html`<rect x="4" y="7" width="13" height="13" rx="2.5" /><path
      d="M7.5 4H18a2.5 2.5 0 0 1 2.5 2.5V17"
    />`,
  user: html`<circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />`,
  back: html`<path d="m14.5 6-6 6 6 6" />`,
  next: html`<path d="m9.5 6 6 6-6 6" />`,
  x: html`<path d="m6 6 12 12M18 6 6 18" />`,
  check: html`<path d="m5.5 12.5 4.5 4.5 8.5-9.5" />`,
  play: html`<path d="M8 5.5v13l10.5-6.5z" />`,
  pause: html`<path d="M8.5 5.5v13M15.5 5.5v13" />`,
  minus: html`<path d="M6 12h12" />`,
  plus: html`<path d="M12 6v12M6 12h12" />`,
  search: html`<circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" />`,
  sliders: html`<path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2" /><circle
      cx="9"
      cy="16"
      r="2"
    />`,
  lock: html`<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5" /><path
      d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"
    />`,
  link: html`<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path
      d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
    />`,
  flame: html`<path
      d="M12 3.5c.6 3.2 4.5 5 4.5 9.6A4.5 4.5 0 0 1 12 17.6a4.5 4.5 0 0 1-4.5-4.5c0-1.7.8-2.9 1.8-3.9.2 1.3.9 2.1 1.7 2.3-.4-2.9.2-5.8 1-8z"
    /><path d="M8 20.5h8" />`,
  restore: html`<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4" /><path d="M4 4.5V8h3.5" />`,
  out: html`<path d="M14 4.5H6.5v15H14M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" />`,
  rew: html`<path d="M11 7 6 12l5 5M18 7l-5 5 5 5" />`,
  fwd: html`<path d="m13 7 5 5-5 5M6 7l5 5-5 5" />`,
  file: html`<path d="M7 3.5h7l4 4v13H7z" /><path d="M14 3.5v4h4M9.5 12h6M9.5 15h6M9.5 18h4" />`,
  trash: html`<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" />`,
};
export const icon = (n, cl = "") =>
  html`<svg class="ic ${cl}" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[n] || ""}</svg>`;
const COVER_PATHS = {
  Physics: html`<path d="M14 46 46 14" /><path d="M38 14h8v8" /><circle cx="22" cy="38" r="3" /><path
      d="M12 52h40"
      stroke-dasharray="2 3"
    />`,
  Chemistry: html`<path d="M32 10 50 20.5v21L32 52 14 41.5v-21z" /><path
      d="M32 18 43 24.5v13L32 44 21 37.5v-13z"
    />`,
  Biology: html`<path d="M20 10c0 14 24 14 24 22S20 40 20 54" /><path
      d="M44 10c0 14-24 14-24 22s24 8 24 22"
    /><path d="M24 18h16M24 46h16M27 32h10" />`,
  Maths: html`<path d="M10 42c6-20 12-20 18 0s12 20 18 0" /><path d="M8 32h48M32 8v48" />`,
  Upload: html`<path d="M18 8h20l10 10v38H18z" /><path d="M38 8v10h10M24 30h18M24 37h18M24 44h12" />`,
};
export const glyph = (s) =>
  html`<svg class="cover-glyph" viewBox="0 0 64 64" aria-hidden="true">
    ${COVER_PATHS[s] || COVER_PATHS.Upload}
  </svg>`;
