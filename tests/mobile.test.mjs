import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { go, launch, serve, signIn } from "./helpers.mjs";

const mobile = fileURLToPath(new URL("../mobile/", import.meta.url));
let env;
before(async () => {
  execFileSync(process.execPath, [`${mobile}build.mjs`]);
  env = await launch();
});
after(() => env.close());

test("the files copied into the phone app start, and the app shows no way to pay", async (t) => {
  const site = await serve(`${mobile}www`);
  const { context, page, errors } = await env.device();
  t.after(async () => {
    await context.close();
    site.close();
  });
  await context.addInitScript(() => {
    const App = {
      addListener: (name, fn) => (window[`on${name}`] = fn),
      exitApp: () => (window.left = true),
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { App } };
  });
  await page.goto(site.url);
  await signIn(page, "asha@test.in");
  await go(page, "#read/phy-11-01", "#rplay");
  await go(page, "#book/che-12", ".bookhead");
  assert.equal(await page.locator("a[href='#unlock']").count(), 0);
  await page.evaluate(() => (location.hash = "#unlock"));
  await page.waitForFunction(() => location.hash === "#account");
  assert.equal(await page.locator("#codeform").count(), 0);
  assert.equal(await page.locator("#restore").count(), 0);
  assert.match(await page.locator("a[href*='/privacy/']").getAttribute("href"), /#in-app$/);

  assert.equal(await page.getByText("getsharpapp.com to upgrade").count(), 0);

  // A locked chapter answers every tap, not only the first.
  await go(page, "#book/che-12", ".bookhead");
  for (let k = 0; k < 2; k++) {
    await page.locator(".list__item").first().click();
    await page.waitForSelector("#toast:visible");
    await page.waitForFunction(() => location.hash === "#book/che-12");
    await page.evaluate(() => (document.querySelector("#toast").hidden = true));
  }

  // Android's back button closes a dialog first, and leaves the app only from the home screen.
  await go(page, "#account", "#del");
  await page.click("#del");
  await page.evaluate(() => window.onbackButton());
  assert.equal(await page.locator("#layer .dialog").count(), 0);
  assert.equal(await page.evaluate(() => location.hash), "#account");
  await go(page, "#home", ".grid-home");
  await page.evaluate(() => window.onbackButton());
  assert.equal(await page.evaluate(() => window.left), true);
  assert.deepEqual(errors, []);
});

test("once payments are open only the Android app says where to upgrade, with no link", async (t) => {
  const site = await serve(`${mobile}www`);
  t.after(() => site.close());
  for (const [platform, hints] of [
    ["android", 1],
    ["ios", 0],
  ]) {
    const { context, page, errors } = await env.device();
    t.after(() => context.close());
    await context.addInitScript((name) => {
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => name, Plugins: {} };
      let config;
      Object.defineProperty(window, "SHARP_CONFIG", {
        get: () => config,
        set: (c) => (config = { ...c, RAZORPAY_KEY_ID: "rzp_test_x" }),
      });
    }, platform);
    await page.goto(site.url);
    await signIn(page, "asha@test.in");
    const hint = page.getByText("Go to getsharpapp.com to upgrade.");
    await go(page, "#account", "#signout");
    assert.equal(await hint.count(), hints, platform);
    await go(page, "#book/che-12", ".bookhead");
    assert.equal(await hint.count(), hints, platform);
    assert.equal(await page.locator("a", { hasText: "upgrade" }).count(), 0);
    assert.deepEqual(errors, []);
  }
});
