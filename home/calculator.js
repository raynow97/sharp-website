/* "Time saved": a chapter at the average reading speed against a faster one. */
import { $ } from "../shared/dom.js";

const AVERAGE_WPM = 238; // Brysbaert, 2019

export const chosenSpeed = () => $("cWpm").value;

const calcWords = $("cWords");
const calcSpeed = $("cWpm");
function calc() {
  const n = Math.min(500000, Math.max(0, Math.round(+calcWords.value) || 0));
  const s = +calcSpeed.value;
  const a = n / AVERAGE_WPM;
  const b = n / s;
  const d = a < 100 ? 1 : 0;
  const r = (v) => +v.toFixed(d);
  const A = r(a);
  const B = r(b);
  $("cA").textContent = A;
  $("cB").textContent = B;
  $("cD").textContent = r(A - B);
  $("cWpmv").textContent = `${s} wpm`;
  $("cBl").textContent = `At ${s} wpm`;
  $("cSum").textContent =
    `That is ${A ? Math.round(((A - B) / A) * 100) : 0}% less time on each pass through the chapter.`;
  $("cSet").textContent = `Set the reader to ${s} wpm`;
}
calcWords.addEventListener("input", calc);
calcSpeed.addEventListener("input", calc);
calc();
