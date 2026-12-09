// Copies the web app (../app) and the library (../library) into www/ for Capacitor.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url).pathname;
const www = new URL("./www/", import.meta.url).pathname;
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(root + "app", www, { recursive: true });
cpSync(root + "library", www + "library", { recursive: true });
for (const f of ["favicon.svg", "apple-touch-icon.png"]) cpSync(root + f, www + f);
// Inside the app the files sit at the root, so fix the two ../ links.
const p = www + "index.html";
writeFileSync(p, readFileSync(p, "utf8").replaceAll('href="../', 'href="'));
console.log("www ready");
