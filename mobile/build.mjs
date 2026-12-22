// Copies the web app and what it uses (shared code, vendor files, library) into www/ for Capacitor.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url).pathname;
const www = new URL("./www/", import.meta.url).pathname;
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(root + "app", www, { recursive: true });
for (const d of ["shared", "vendor", "library"]) cpSync(root + d, www + d, { recursive: true });
for (const f of ["favicon.svg", "apple-touch-icon.png"]) cpSync(root + f, www + f);
// Inside the app these files sit at the root, so fix the ../ links in the page. Modules need no change:
// a browser reads ../shared from the root as /shared.
const p = www + "index.html";
writeFileSync(p, readFileSync(p, "utf8").replaceAll('href="../', 'href="'));
console.log("www ready");
