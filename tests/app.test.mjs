import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { go, launch, serve, signIn, until } from "./helpers.mjs";

let env;
before(async () => (env = await launch()));
after(() => env.close());

/** Opens the app on a new device, signed in unless `email` is null. The test fails on any page error. */
async function app(t, { email = "asha@test.in", setup, ...options } = {}) {
  const d = await env.device(options);
  t.after(async () => {
    assert.deepEqual(d.errors, []);
    await d.context.close();
  });
  if (setup) {
    await d.context.addInitScript(setup);
  }
  await d.page.goto(`${env.site.url}/app/`);
  if (email) {
    await signIn(d.page, email);
  }
  return d.page;
}
const server = (page, table) => page.evaluate((x) => window.server.db[x], table);
const makePaid = async (page) => {
  await page.evaluate(() => {
    const db = window.server.db;
    db.profiles[0].plan = "pro";
    localStorage.setItem("stub-db", JSON.stringify(db));
  });
  await page.reload();
  await page.waitForSelector(".grid-home");
  await page.waitForFunction(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("sharp-app-v1:"));
    return k && JSON.parse(localStorage[k]).profile.plan === "pro";
  });
};
const record = (page, email) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), `sharp-app-v1:uid-${email.split("@")[0]}`);
async function signOut(page) {
  await go(page, "#account", "#signout");
  await page.click("#signout");
  await page.waitForSelector("#em");
}

test("every screen opens on a phone and on a desktop", async (t) => {
  for (const viewport of [
    { width: 375, height: 740 },
    { width: 1280, height: 800 },
  ]) {
    const page = await app(t, { viewport });
    for (const [hash, selector] of [
      ["#library", "#blist li"],
      ["#book/phy-11", "#gen"],
      ["#read/phy-11-01", "#rplay"],
      ["#cards", "#mk"],
      ["#deck/phy-11", "#addc"],
      ["#study/all", ".title--lg"],
      ["#profile", "#pn"],
      ["#settings", "[data-step]"],
      ["#account", "#signout"],
      ["#unlock", "#codeform"],
      ["#nonsense", ".view"],
      ["#home", ".grid-home"],
    ]) {
      await go(page, hash, selector);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(wide <= 0, `${hash} scrolls sideways by ${wide}px at ${viewport.width}px`);
    }
  }
});

test("two students on one device keep separate progress", async (t) => {
  const page = await app(t);
  await go(page, "#read/phy-11-01", "#rfwd");
  await page.waitForFunction(
    () => document.querySelector("#rpct") && document.querySelector("#rleft").textContent,
  );
  await page.click("#rfwd");
  await signOut(page);
  await signIn(page, "bilal@test.in");
  assert.deepEqual((await record(page, "bilal@test.in")).progress, {});
  assert.deepEqual(
    (await server(page, "progress")).map((r) => r.user_id),
    ["uid-asha"],
  );
  await signOut(page);
  await signIn(page, "asha@test.in");
  assert.ok((await record(page, "asha@test.in")).progress["phy-11-01"].p > 0);
});

test("the record from before the update moves to its own account only", async (t) => {
  const setup = () => {
    if (!localStorage.getItem("seeded")) {
      localStorage.setItem("seeded", "1");
      localStorage.setItem(
        "sharp-app-v1",
        JSON.stringify({
          v: 1,
          profile: { email: "asha@test.in" },
          progress: { "phy-11-02": { p: 50, n: 700, at: 5 } },
        }),
      );
    }
  };
  const own = await app(t, { setup });
  assert.equal((await record(own, "asha@test.in")).progress["phy-11-02"].p, 50);
  const other = await app(t, { setup, email: "bilal@test.in" });
  assert.deepEqual((await record(other, "bilal@test.in")).progress, {});
});

test("a change made while a save is on its way is not lost", async (t) => {
  const page = await app(t);
  await go(page, "#profile", "#pn");
  await page.evaluate(() => (window.server.lag = 600));
  const { first, second } = await page.evaluate(async () => {
    const { push } = await import("/app/js/sync.js");
    const { state } = await import("/app/js/state.js");
    const set = (p) => {
      state.progress["phy-11-03"] = { p, n: 700, at: Date.now() + p };
      state.dirty.p["phy-11-03"] = 1;
    };
    set(10);
    const one = push();
    await new Promise((ok) => setTimeout(ok, 200));
    set(99);
    await one;
    const stillDirty = !!state.dirty.p["phy-11-03"];
    await push();
    return {
      first: stillDirty,
      second: window.server.db.progress.find((r) => r.item_id === "phy-11-03").pos,
    };
  });
  assert.equal(first, true);
  assert.equal(second, 99);
});

test("more than 1,000 flashcards all arrive on a new device", async (t) => {
  const setup = () => {
    const at = new Date().toISOString();
    const cards = Array.from({ length: 2300 }, (_, k) => ({
      user_id: "uid-asha",
      id: `c${k}`,
      deck: "phy-11",
      src: "",
      q: `Q${k} ____`,
      a: "x",
      due: "2030-01-01",
      ivl: 1,
      reps: 1,
      deleted: false,
      updated_at: at,
    }));
    localStorage.setItem("stub-db", JSON.stringify({ profiles: [], progress: [], days: [], cards }));
  };
  const page = await app(t, { setup });
  await until(page, async () => {
    const { state } = await import("/app/js/state.js");
    return Object.keys(state.cards).length === 2300;
  });
});

test("reader: words, page, jump, speed, card from a line, chapter test", async (t) => {
  const page = await app(t);
  await page.evaluate(async () => ((await import("/app/js/state.js")).state.settings.wpm = 1000));
  await go(page, "#read/phy-11-01", "#rplay");
  await page.waitForFunction(() => document.querySelector("#rleft").textContent);
  await page.click("#rplay");
  await page.waitForTimeout(900);
  await page.keyboard.press("Space");
  const word = await page.evaluate(() => document.querySelector("#rw").textContent.trim());
  assert.ok(word.length > 0);

  await page.keyboard.press("p");
  assert.equal(await page.locator("#rpage .is-lit").textContent(), word, "the page lights the same word");
  await page.locator("#rpage [data-w='40']").click();
  assert.equal(await page.locator("#rpage .is-lit").getAttribute("data-w"), "40");
  await page.keyboard.press("p");
  assert.ok(await page.locator("#rw").isVisible());
  assert.ok(!(await page.locator("#rpage").isVisible()));

  await page.click("#rcard");
  await page.locator("#lcwords button").nth(2).click();
  const hidden = await page.locator("#lcwords button").nth(2).textContent();
  await page.click("#lcsave");
  const cards = await page.evaluate(async () =>
    Object.values((await import("/app/js/state.js")).state.cards),
  );
  assert.equal(cards.length, 1);
  assert.ok(hidden.includes(cards[0].a) && cards[0].q.includes("____"));

  const bar = await page.locator("#rtrack").boundingBox();
  await page.mouse.click(bar.x + bar.width - 1, bar.y + bar.height / 2);
  await page.keyboard.press("ArrowLeft");
  await page.click("#rplay");
  await page.waitForSelector("#rtest:visible", { timeout: 20000 });
  await page.click("#rtest");
  await page.waitForSelector("#sc");
  await page.keyboard.press("Space");
  await page.keyboard.press("2");
  await page.waitForFunction(
    () =>
      /^2 \//.test(document.querySelector(".topbar .label").textContent) || !document.querySelector("#sc"),
  );
});

test("PDF, EPUB and text files open by chapter and survive a reload", async (t) => {
  const page = await app(t);
  await makePaid(page);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= 6; n++) {
    const sheet = pdf.addPage();
    sheet.drawText("Coaching Notes", { x: 50, y: 810, size: 9, font });
    for (let line = 0; line < 45; line++) {
      sheet.drawText(`Line ${line} of page ${n} says that the body moves with constant speed in a line.`, {
        x: 50,
        y: 780 - line * 16,
        size: 10,
        font,
      });
    }
  }
  const files = [
    { name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()) },
    {
      name: "plain.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("The cell is the unit of life. ".repeat(40)),
    },
    {
      name: "book.epub",
      mimeType: "application/epub+zip",
      buffer: await readFile(new URL("book.epub", import.meta.url)),
    },
  ];
  const expected = [/Pages? 1/, /plain/, /The Cell/];
  for (const [k, file] of files.entries()) {
    await go(page, "#library", "#file");
    await page.setInputFiles("#file", file);
    await page.waitForFunction(() => location.hash.startsWith("#book/up-"), null, { timeout: 15000 });
    await page.waitForSelector("#gen");
    assert.match(await page.locator(".list__title").first().textContent(), expected[k]);
  }
  await page.reload();
  await page.waitForSelector("#gen");
  await page.locator(".list__item").nth(1).click();
  await page.waitForFunction(() => document.querySelector("#rleft")?.textContent);
  assert.match(
    await page.evaluate(async () => (await import("/app/js/player.js")).player.words.join(" ")),
    /^Tissue/,
  );

  await go(page, "#library", "#file");
  await page.setInputFiles("#file", {
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("not a pdf"),
  });
  await page.waitForFunction(() => /could not|cannot/i.test(document.querySelector("#umsg").textContent));
});

test("free limits send the reader to the paywall", async (t) => {
  const page = await app(t);
  await go(page, "#read/che-12-01", ".paywrap");
  await go(page, "#library", "#pasteBtn");
  for (let k = 0; k < 2; k++) {
    await go(page, "#library", "#pasteBtn");
    await page.click("#pasteBtn");
    await page.fill("#px", `Notes ${k} ${"about the motion of bodies ".repeat(10)}`);
    await page.click("#pSave");
    await page.waitForFunction(() => location.hash !== "#library");
  }
  assert.equal(await page.evaluate(() => location.hash), "#unlock");
});

test("institute link: sign in, then the code opens every book", async (t) => {
  const d = await env.device();
  t.after(() => d.context.close());
  await d.page.goto(`${env.site.url}/app/#join/GOOD-CODE-22`);
  await signIn(d.page, "asha@test.in");
  assert.equal(await d.page.inputValue("#code"), "GOOD-CODE-22");
  await d.page.evaluate(() => (window.server.codes.FULL = { ok: false, reason: "full" }));
  await d.page.fill("#code", "FULL");
  await d.page.click("#codeform button");
  await d.page.waitForFunction(() => /seat/.test(document.querySelector("#codemsg").textContent));
  await d.page.fill("#code", "GOOD-CODE-22");
  await d.page.click("#codeform button");
  await d.page.waitForSelector(".grid-home");
  await go(d.page, "#read/che-12-01", "#rplay");
  await go(d.page, "#account", "#signout");
  assert.match(await d.page.locator("main").textContent(), /ABC Classes/);
  assert.deepEqual(d.errors, []);
});

test("deleting an account clears its record from the device", async (t) => {
  const page = await app(t);
  await go(page, "#account", "#del");
  await page.click("#del");
  await page
    .locator("#layer .btn")
    .filter({ hasText: /delete/i })
    .click();
  await page.waitForSelector("#em");
  assert.equal(await record(page, "asha@test.in"), null);
});

test("settings are kept and sent to the account", async (t) => {
  const page = await app(t);
  await go(page, "#settings", "[data-seg='view']");
  await page.click("[data-seg='theme'] [data-v='dark']");
  await page.click("[data-seg='view'] [data-v='page']");
  await go(page, "#read/phy-11-01", "#rpage span");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  await page.waitForFunction(() => window.server.db.profiles[0].settings.view === "page", null, {
    timeout: 8000,
  });
});

test("with no internet the installed app opens the account and its chapters", async (t) => {
  const site = await serve(); // its own server, so that it can be switched off
  const { context, page, errors } = await env.device({ serviceWorkers: "allow" });
  t.after(() => context.close());
  await page.goto(`${site.url}/app/`);
  await signIn(page, "asha@test.in");
  // Test routes do not reach a service worker, so the Supabase stub goes into its saved files.
  const stub = await readFile(new URL("supabase-stub.js", import.meta.url), "utf8");
  await until(page, async () => !!(await caches.match("/library/phy-11-05.json")));
  await page.evaluate(async (body) => {
    const url = new URL("/vendor/supabase.js", location).href;
    await (
      await caches.open("sharp-v1")
    ).put(url, new Response(body, { headers: { "content-type": "text/javascript" } }));
    localStorage.setItem("stub-offline", "1");
  }, stub);
  await context.unrouteAll();
  site.close();
  await page.reload();
  await page.waitForSelector(".grid-home", { timeout: 15000 });
  await go(page, "#read/phy-11-05", "#rplay");
  await page.waitForFunction(() => document.querySelector("#rleft").textContent);
  assert.deepEqual(errors, []);
});

test("sign out with no internet holds after a restart", async (t) => {
  // The real library, with every request to the server cut off.
  const { context, page, errors } = await env.device({ realSupabase: true });
  t.after(() => context.close());
  await page.goto(`${env.site.url}/app/`);
  await page.waitForSelector("#em");
  await page.evaluate(async () => {
    const { config } = await import("/app/js/config.js");
    const user = { id: "uid-asha", email: "asha@test.in" };
    const part = (x) => btoa(JSON.stringify(x)).replace(/=+$/, "");
    const exp = Math.floor(Date.now() / 1000) + 3600;
    localStorage.setItem(
      `sb-${new URL(config.SUPABASE_URL).hostname.split(".")[0]}-auth-token`,
      JSON.stringify({
        access_token: `${part({ alg: "HS256" })}.${part({ sub: user.id, exp })}.c2ln`,
        refresh_token: "r",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: exp,
        user,
      }),
    );
  });
  await page.reload();
  await page.waitForSelector(".grid-home");
  await signOut(page);
  await page.waitForFunction(() => !Object.keys(localStorage).some((k) => k.endsWith("-auth-token")));
  await page.reload();
  await page.waitForSelector("#em");
  assert.deepEqual(errors, []);
});

test("the profile shows the plan of a paid account", async (t) => {
  const page = await app(t);
  await go(page, "#profile", "#pn");
  assert.equal(await page.locator(".tag--plan").count(), 0);
  await go(page, "#home", ".grid-home");
  await makePaid(page);
  await go(page, "#profile", "#pn");
  assert.equal(await page.locator(".tag--plan").textContent(), "Pro");
});

test("Pro ends after its year, and the reader hears about it first", async (t) => {
  const page = await app(t);
  const days = (n) => new Date(Date.now() + n * 864e5).toISOString();
  const setUntil = async (until) => {
    await go(page, "#home", ".grid-home");
    await page.evaluate((x) => {
      Object.assign(window.server.db.profiles[0], { plan: "pro", plan_until: x });
      localStorage.setItem("stub-db", JSON.stringify(window.server.db));
    }, until);
    await page.reload();
    await page.waitForSelector(".grid-home");
    await page.waitForFunction((x) => {
      const k = Object.keys(localStorage).find((y) => y.startsWith("sharp-app-v1:"));
      return k && JSON.parse(localStorage[k]).profile.plan_until === x;
    }, until);
    await go(page, "#cards", "#mk");
    await go(page, "#home", ".grid-home");
  };
  const locked = async () => {
    await go(page, "#book/che-12", ".bookhead");
    return (await page.locator("#gen").count()) === 0;
  };

  await setUntil(days(200));
  assert.equal(await page.locator("#plannote").count(), 0);
  assert.equal(await locked(), false);
  await go(page, "#account", "#signout");
  assert.match(await page.locator(".rows").textContent(), /Pro until/);
  assert.equal(await page.locator("a[href='#unlock']").count(), 0, "no early renewal");

  await setUntil(days(10));
  assert.match(await page.locator("#plannote").textContent(), /Your Pro year ends on/);
  assert.equal(await locked(), false);
  await go(page, "#unlock", ".pay");
  assert.match(await page.locator(".pay").textContent(), /Your new year starts on/);

  await setUntil(days(-1));
  assert.match(await page.locator("#plannote").textContent(), /ended on/);
  assert.equal(await locked(), true);
  await go(page, "#profile", "#pn");
  assert.equal(await page.locator(".tag--plan").count(), 0);
});

test("deleting the account removes its files from the device", async (t) => {
  const page = await app(t);
  await go(page, "#library", "#file");
  await page.setInputFiles("#file", {
    name: "my-notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Some words of my own. ".repeat(40)),
  });
  await page.waitForFunction(() => location.hash.startsWith("#book/up-"));
  const files = () =>
    page.evaluate(
      () =>
        new Promise((ok) => {
          const open = indexedDB.open("sharp", 1);
          open.onsuccess = () => {
            const q = open.result.transaction("up").objectStore("up").count();
            q.onsuccess = () => ok(q.result);
          };
        }),
    );
  assert.equal(await files(), 1);
  await go(page, "#account", "#del");
  await page.click("#del");
  await page.click("dialog button:has-text('Delete account'), .dialog button:has-text('Delete account')");
  await page.waitForSelector("#em");
  assert.equal(await files(), 0);
});

test("the home cards hold long numbers on a narrow phone", async (t) => {
  const setup = () => {
    const days = Array.from({ length: 112 }, (_, k) => {
      const d = new Date();
      d.setDate(d.getDate() - k);
      const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0"));
      return { user_id: "uid-asha", day: day.join("-"), secs: 780, words: 3000, cards: 0 };
    });
    localStorage.setItem("stub-db", JSON.stringify({ profiles: [], progress: [], days, cards: [] }));
  };
  for (const width of [320, 360]) {
    const page = await app(t, { setup, viewport: { width, height: 740 } });
    await page.waitForFunction(() => document.querySelector(".streak__num .num").textContent === "112");
    const over = await page.evaluate(() =>
      [...document.querySelectorAll(".grid-home .label, .grid-home .num, .grid-home .streak__unit")]
        .filter((el) => {
          const text = document.createRange();
          text.selectNodeContents(el);
          const card = el.closest(".card").getBoundingClientRect();
          return text.getBoundingClientRect().right > card.right - 12;
        })
        .map((el) => el.textContent),
    );
    assert.deepEqual(over, [], `${width}px`);
  }
});

test("reading waits when the app goes to the background", async (t) => {
  const page = await app(t);
  await go(page, "#read/phy-11-01", "#rplay");
  await page.waitForFunction(() => document.querySelector("#rleft").textContent);
  await page.click("#rplay");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.equal(await page.getAttribute("#rplay", "aria-label"), "Play");
});

test("a throwaway email is refused with a clear message", async (t) => {
  const page = await app(t, { email: null });
  await page.fill("#em", "asha@mailinator.com");
  await page.click("#esend");
  await page.waitForFunction(() => /regular email/.test(document.querySelector("#eerr").textContent));
  assert.equal(await page.locator("#code").count(), 0);
});
