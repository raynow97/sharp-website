/* Small helpers used by both the homepage and the app. */
export const $ = (id) => document.getElementById(id);

export const esc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

/** Template tag for markup. It only joins the parts: escape user text with esc(). */
export const html = (strings, ...values) => String.raw({ raw: strings.map((s) => s) }, ...values);

export async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); // a dead connection must not hang the screen
  if (!r.ok) {
    throw new Error(`http ${r.status}`);
  }
  return r.json();
}

export function loadScript(src) {
  return new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error(`load ${src}`));
    document.head.appendChild(s);
  });
}
