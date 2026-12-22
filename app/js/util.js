export { $, esc, getJson, html, loadScript } from "../../shared/dom.js";

export const okId = (s) => typeof s === "string" && /^[a-z0-9:-]{1,80}$/.test(s);
export const pad2 = (n) => String(n).padStart(2, "0");
export const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const addDays = (s, n) => {
  const [y, m, d] = s.split("-").map(Number);
  return dateKey(new Date(y, m - 1, d + n));
};
export const now = () => Date.now();
export const formatNumber = (n) => Math.round(n).toLocaleString("en-IN");
export function hash(s) {
  let h = 0;
  for (let k = 0; k < s.length; k++) {
    h = (h * 31 + s.charCodeAt(k)) | 0;
  }
  return (h >>> 0).toString(36);
}
export function randomId() {
  return Math.random().toString(36).slice(2, 10) + now().toString(36).slice(-4);
}
