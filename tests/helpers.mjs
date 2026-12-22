// Set CHROMIUM to use a browser that is already on this computer.
// A small file server, a stand-in for Supabase, and a browser page wired to both.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

export async function serve(root = ROOT) {
  const server = http.createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path.endsWith("/")) {
      path += "index.html";
    }
    try {
      const body = await readFile(join(root, normalize(path)));
      res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => (server.close(), server.closeAllConnections()),
  };
}

export async function launch() {
  const site = await serve();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  return {
    site,
    /** Opens a fresh device. Any page error fails the test through `errors`. */
    async device(options = {}) {
      const context = await browser.newContext({ serviceWorkers: "block", ...options });
      const errors = [];
      await context.route(/^https:/, (r) => r.abort());
      if (!options.realSupabase) {
        const stub = await readFile(new URL("supabase-stub.js", import.meta.url), "utf8");
        await context.route("**/vendor/supabase.js", (r) =>
          r.fulfill({ contentType: "text/javascript", body: stub }),
        );
      }
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      return { context, page, errors };
    },
    async close() {
      await browser.close();
      site.close();
    },
  };
}

export async function signIn(page, email) {
  await page.fill("#em", email);
  await page.click("#esend");
  await page.locator("#code").fill("12345678");
  await page.waitForSelector(".grid-home, .paywrap");
}

export const go = async (page, hash, selector) => {
  await page.evaluate((h) => (location.hash = h), hash);
  await page.waitForSelector(selector);
};

/** Waits until an async check inside the page is true. (waitForFunction does not wait for promises.) */
export async function until(page, check, ms = 20000) {
  for (const end = Date.now() + ms; Date.now() < end;) {
    if (await page.evaluate(check)) {
      return;
    }
    await page.waitForTimeout(100);
  }
  throw new Error(`Never became true: ${check}`);
}
