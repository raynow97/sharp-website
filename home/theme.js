/* Light and dark switch. The saved choice is applied in index.html before the page paints. */
import { $ } from "../shared/dom.js";
import { storage } from "./storage.js";

const rootEl = document.documentElement;
const darkQuery = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (rootEl.dataset.theme ? rootEl.dataset.theme === "dark" : darkQuery.matches);
const label = () => {
  const b = $("theme");
  const to = isDark() ? "light" : "dark";
  b.dataset.to = to;
  b.title = `Switch to ${to} mode`;
  b.setAttribute("aria-label", b.title);
};
$("theme").addEventListener("click", () => {
  rootEl.dataset.theme = isDark() ? "light" : "dark";
  storage.set("sharp-theme", rootEl.dataset.theme);
  label();
});
darkQuery.addEventListener && darkQuery.addEventListener("change", label);
label();
