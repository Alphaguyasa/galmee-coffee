/* Galmee Coffee service worker: offline shell.
 * - Static build assets: cache first (file names are content-hashed).
 * - Page navigations: network first, then the cached copy, then /offline.
 * - Supabase/API calls are never cached here; offline writes go through the Dexie queue.
 * - "warm" message: while online, the app asks for the Today, Buy and Give money pages (and the
 *   scripts they load) to be cached, so a weighing can be entered after the phone is
 *   switched on with no network, even if Buy was never opened before.
 * - "forget-pages" message (logout): every cached page is removed, so the next login
 *   on a shared phone never sees the previous business's farmers.
 */
const VERSION = "v1";
const SHELL_CACHE = `galmee-shell-${VERSION}`;
const PAGE_CACHE = `galmee-pages-${VERSION}`;
const PRECACHE = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL_CACHE, PAGE_CACHE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const WARM_PATHS = ["/", "/buy", "/pay"];
/** Pages opened with a query (?done=…, ?farmer=…) fall back to their warmed copy without it. */
const QUERY_PATHS = ["/buy", "/pay"];
const ASSET_RE = /\/_next\/static\/[^"'\s)\\]+/g;

/** Content-hashed script and style files referenced by a page, so it can start offline. */
function staticAssets(html) {
  return [...new Set(html.match(ASSET_RE) || [])];
}

async function cacheAssets(html) {
  const shell = await caches.open(SHELL_CACHE);
  await Promise.all(
    staticAssets(html).map(async (path) => {
      if (await shell.match(path)) return;
      const res = await fetch(path);
      if (res.ok) await shell.put(path, res);
    }),
  );
}

async function warm(path) {
  const res = await fetch(path, { credentials: "same-origin", redirect: "follow" });
  // Logged out (redirected to /login) or an error page: keep whatever copy is there.
  if (!res.ok || res.redirected || !(res.headers.get("content-type") || "").includes("text/html")) return;
  const html = await res.clone().text();
  await (await caches.open(PAGE_CACHE)).put(path, res);
  await cacheAssets(html);
}

self.addEventListener("message", (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  const type = event.data && event.data.type;
  if (type === "warm") {
    event.waitUntil(Promise.all(WARM_PATHS.map((p) => warm(p).catch(() => undefined))));
  } else if (type === "forget-pages") {
    event.waitUntil(caches.delete(PAGE_CACHE));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(PAGE_CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
        // /buy?done=… (after a saved weighing) and /pay?farmer=… fall back to the warmed page.
        .catch(
          async () =>
            (await caches.match(request, { ignoreVary: true })) ||
            (QUERY_PATHS.includes(url.pathname) ? await caches.match(url.pathname, { cacheName: PAGE_CACHE, ignoreVary: true }) : undefined) ||
            (await caches.match("/offline")) ||
            Response.error(),
        ),
    );
  }
});
