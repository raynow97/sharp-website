import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { launch } from "./helpers.mjs";

let env;
before(async () => (env = await launch()));
after(() => env.close());

async function home(t, path = "/", options = {}) {
  const d = await env.device(options);
  t.after(async () => {
    assert.deepEqual(d.errors, []);
    await d.context.close();
  });
  await d.page.goto(env.site.url + path);
  await d.page.waitForFunction(() => document.querySelector("#left").textContent);
  return d.page;
}

test("the sample plays, pauses and keeps its place", async (t) => {
  const page = await home(t);
  await page.click("#play");
  await page.waitForTimeout(1500);
  await page.click("#play");
  const word = await page.locator("#w").textContent();
  await page.reload();
  await page.waitForFunction(() => !/^Press/.test(document.querySelector("#w").textContent));
  assert.ok(word.trim());
});

test("the free library opens Physics 11 and sends other books to the app", async (t) => {
  const page = await home(t);
  await page.click("#bLib");
  await page.locator(".ch").first().click();
  await page.waitForFunction(() =>
    /^Physics 11/.test(document.querySelector("#pick").selectedOptions[0].text),
  );
  await page.click("#bLib");
  await page.click(".chip[data-c='12']");
  assert.match(await page.locator(".ch").first().textContent(), /Lifetime/);
  await page.locator(".ch").first().click();
  await page.waitForURL(/\/app\//);
  await page.waitForSelector("#em");
});

test("a teacher's chapter link opens any chapter at the set speed", async (t) => {
  const page = await home(t, "/#c=che-12-01&w=400");
  await page.waitForFunction(() =>
    /^Chemistry 12/.test(document.querySelector("#pick").selectedOptions[0].text),
  );
  assert.equal(await page.inputValue("#wpm"), "400");
});

test("pasted text travels inside a share link", async (t) => {
  const page = await home(t);
  await page.click("#bPaste");
  await page.fill("#mine", "Momentum is mass times velocity. It is a vector. ".repeat(20));
  await page.click("#go");
  await page.click("#play");
  await page.click("#bShare");
  await page.waitForFunction(() => document.querySelector("#link").value.includes("#r="));
  const link = await page.inputValue("#link");
  const other = await home(t, link.slice(env.site.url.length));
  assert.match(await other.locator("#ctx").textContent(), /Momentum is mass/);
});

test("a text file opens and an unknown file explains itself", async (t) => {
  const page = await home(t);
  await page.click("#bPaste");
  const file = (name, body, mimeType = "text/plain") => ({ name, mimeType, buffer: Buffer.from(body) });
  await page.setInputFiles("#file", file("a.txt", "Force equals mass times acceleration. ".repeat(10)));
  await page.waitForFunction(() => /words/.test(document.querySelector("#fmsg").textContent));
  await page.setInputFiles("#file", file("notes.docx", "x", "application/zip"));
  await page.waitForFunction(() => /PDF|EPUB|open/i.test(document.querySelector("#fmsg").textContent));
});

test("home, privacy and terms fit a phone and link to each other", async (t) => {
  const page = await home(t, "/", { viewport: { width: 360, height: 700 } });
  for (const path of ["/", "/privacy/", "/terms/"]) {
    await page.goto(env.site.url + path);
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, path);
    for (const href of await page.$$eval("a[href^='/']", (links) =>
      links.map((a) => a.getAttribute("href")),
    )) {
      assert.equal((await page.request.get(env.site.url + href.split("#")[0])).status(), 200, href);
    }
  }
});

test("terms and privacy opened from the phone app never show the menu", async (t) => {
  const { context, page } = await env.device();
  t.after(() => context.close());
  await page.goto(`${env.site.url}/terms/#in-app`);
  assert.equal(await page.locator(".top").isVisible(), false);
  await page.click("a[href*='/privacy/']");
  await page.waitForURL("**/privacy/#in-app");
  assert.equal(await page.locator(".top").isVisible(), false);
  await page.click("a[href*='/terms/']");
  await page.waitForURL("**/terms/#in-app");
  assert.equal(await page.locator(".top").isVisible(), false);
});
