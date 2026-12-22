/**
 * Keeps the Today, Buy and Give money pages on the phone (see public/sw.js) so a clerk can
 * weigh coffee after switching the phone on with no network.
 */

/** Re-cache at most once a minute while the clerk moves around the app. */
export const WARM_INTERVAL_MS = 60_000;

export function shouldWarm(lastWarmedAt: number | null, now: number, online: boolean): boolean {
  if (!online) return false;
  return lastWarmedAt === null || now - lastWarmedAt >= WARM_INTERVAL_MS;
}

type Messenger = { postMessage(message: unknown): void };

function worker(): Messenger | null {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.controller;
}

/** Asks the service worker to fetch and keep fresh copies of the offline pages. */
export function warmPages(target: Messenger | null = worker()): boolean {
  if (!target) return false;
  target.postMessage({ type: "warm" });
  return true;
}

/** Page caches written by public/sw.js (any version). */
export const PAGE_CACHE_PREFIX = "galmee-pages-";

/**
 * Removes every cached page on logout, so the next login on a shared phone never
 * sees the previous business's farmers or purchases.
 */
export async function forgetPages(store: Pick<CacheStorage, "keys" | "delete"> | null = typeof caches === "undefined" ? null : caches): Promise<void> {
  worker()?.postMessage({ type: "forget-pages" });
  if (!store) return;
  const keys = await store.keys();
  await Promise.all(keys.filter((k) => k.startsWith(PAGE_CACHE_PREFIX)).map((k) => store.delete(k)));
}
