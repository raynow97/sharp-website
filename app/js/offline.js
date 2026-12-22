/* Installing Sharp and reading with no internet (website only: the phone apps carry their own files). */
import { books, canOpen } from "./books.js";
import { LIBRARY_URL, NATIVE } from "./config.js";

const PDF_READER = ["pdf.min.js", "pdf.worker.min.js"].map((f) => `../vendor/${f}`);
const absolute = (path) => new URL(path, location.href).href;
let kept = -1; // how many chapters the worker was last asked to keep

/** Registers the service worker (sw.js). It saves the app itself as the page loads. */
export function startOffline() {
  if (!NATIVE && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("../sw.js").then(keepOffline, (e) => console.warn("offline", e));
  }
}

/** Asks the worker to keep the app and every chapter this plan opens. Runs again after sign-in or an upgrade. */
export async function keepOffline() {
  const chapters = Object.values(books)
    .filter((b) => !b.up && canOpen(b))
    .flatMap((b) => b.ch.filter((c) => !c.os).map((c) => absolute(`${LIBRARY_URL}${c.id}.json`)));
  if (NATIVE || !("serviceWorker" in navigator) || !chapters.length || chapters.length === kept) {
    return;
  }
  kept = chapters.length;
  const own = performance
    .getEntriesByType("resource")
    .map((r) => r.name.split("#")[0])
    .filter((u) => u.startsWith(location.origin));
  const urls = [location.href.split("#")[0], ...own, ...PDF_READER.map(absolute), ...chapters];
  const { active } = await navigator.serviceWorker.ready;
  active.postMessage({ type: "keep", urls: [...new Set(urls)] });
}

/* ---------- install ---------- */
let installEvent = null;
let onInstallable = () => {};
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
  onInstallable();
});

export const isInstalled = () =>
  NATIVE || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const canInstall = () => !!installEvent;
export const whenInstallable = (fn) => (onInstallable = fn);

export async function install() {
  const e = installEvent;
  installEvent = null;
  if (e) {
    await e.prompt();
  }
}
