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
  await context.addInitScript(() => (window.Capacitor = { isNativePlatform: () => true, Plugins: {} }));
  await page.goto(site.url);
  await signIn(page, "asha@test.in");
  await go(page, "#read/phy-11-01", "#rplay");
  await go(page, "#book/che-12", ".bookhead");
  assert.equal(await page.locator("a[href='#unlock']").count(), 0);
  await page.evaluate(() => (location.hash = "#unlock"));
  await page.waitForFunction(() => location.hash === "#account");
  assert.equal(await page.locator("#codeform").count(), 0);
  assert.deepEqual(errors, []);
});
