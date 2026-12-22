/* Service worker: lets Sharp open and read with no internet.
   Pages and code: network first, so an update is never stuck behind an old copy.
   Chapters and fonts: saved copy first, refreshed in the background. */
const CACHE = "sharp-v1";
const NETWORK_WAIT = 3500;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("sharp-") && name !== CACHE) {
          await caches.delete(name);
        }
      }
      await self.clients.claim();
    })(),
  ),
);

/* The app sends the list of files to keep once it has started. */
self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "keep") {
    e.waitUntil(keep(e.data.urls));
  }
});

async function keep(urls) {
  const cache = await caches.open(CACHE);
  for (const url of urls) {
    if (new URL(url).origin === location.origin && !(await cache.match(url))) {
      await cache.add(url).catch(() => {});
    }
  }
}

const isFont = (u) => u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || e.request.headers.has("range")) {
    return;
  }
  if (isFont(url) || (url.origin === location.origin && url.pathname.startsWith("/library/"))) {
    e.respondWith(savedFirst(e));
  } else if (url.origin === location.origin && !url.pathname.startsWith("/testimonials/")) {
    e.respondWith(networkFirst(e));
  }
});

async function fetchAndSave(request) {
  const res = await fetch(request);
  if (res.ok || res.type === "opaque") {
    const cache = await caches.open(CACHE);
    await cache.put(request, res.clone()).catch(() => {}); // storage may be full
  }
  return res;
}

async function savedFirst(e) {
  const saved = await caches.match(e.request);
  const fresh = fetchAndSave(e.request);
  if (!saved) {
    return fresh;
  }
  e.waitUntil(fresh.catch(() => {}));
  return saved;
}

async function networkFirst(e) {
  const fresh = fetchAndSave(e.request);
  e.waitUntil(fresh.catch(() => {}));
  const slow = new Promise((ok) => setTimeout(ok, NETWORK_WAIT));
  try {
    const res = await Promise.race([fresh, slow]);
    if (res) {
      return res;
    }
  } catch (err) {
    // no internet: use the saved copy below
  }
  return (await caches.match(e.request, { ignoreSearch: true })) || fresh;
}
