import { bookProgress, books } from "./books.js";
import { save, state } from "./state.js";
import { queueSync } from "./sync.js";
import { addDays, dateKey, now } from "./util.js";

/* ---------- days, streak ---------- */
export function day(d = dateKey()) {
  return state.days[d] || (state.days[d] = { s: 0, w: 0, c: 0, at: 0 });
}
export function touchDay(d = dateKey()) {
  state.days[d].at = now();
  state.dirty.d[d] = 1;
  save();
  queueSync();
}
export const active = (d) => {
  const x = state.days[d];
  return !!x && (x.s >= 60 || x.c >= 5);
};
export function streak() {
  let d = dateKey();
  let n = 0;
  if (!active(d)) {
    d = addDays(d, -1);
  }
  while (active(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
export function bestStreak() {
  const ks = Object.keys(state.days).filter(active).sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const k of ks) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export function stats() {
  let w = 0;
  let s = 0;
  for (const d of Object.values(state.days)) {
    w += d.w || 0;
    s += d.s || 0;
  }
  const fin = Object.values(books).filter((b) => bookProgress(b) >= 0.97).length;
  return { w, h: s / 3600, best: bestStreak(), fin };
}
