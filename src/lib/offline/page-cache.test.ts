import { describe, expect, it, vi } from "vitest";
import { forgetPages, shouldWarm, warmPages, WARM_INTERVAL_MS } from "./page-cache";

describe("shouldWarm", () => {
  it("never warms offline", () => {
    expect(shouldWarm(null, 1000, false)).toBe(false);
  });
  it("warms the first time online", () => {
    expect(shouldWarm(null, 1000, true)).toBe(true);
  });
  it("waits a minute between warms", () => {
    expect(shouldWarm(1000, 1000 + WARM_INTERVAL_MS - 1, true)).toBe(false);
    expect(shouldWarm(1000, 1000 + WARM_INTERVAL_MS, true)).toBe(true);
  });
});

describe("warmPages", () => {
  it("does nothing without an active service worker", () => {
    expect(warmPages(null)).toBe(false);
  });
  it("sends the warm message", () => {
    const postMessage = vi.fn();
    expect(warmPages({ postMessage })).toBe(true);
    expect(postMessage).toHaveBeenCalledWith({ type: "warm" });
  });
});

describe("forgetPages", () => {
  it("deletes only page caches, keeping the app shell", async () => {
    const deleted: string[] = [];
    const store = {
      keys: async () => ["galmee-shell-v1", "galmee-pages-v1", "galmee-pages-v0", "other"],
      delete: async (k: string) => (deleted.push(k), true),
    };
    await forgetPages(store);
    expect(deleted.sort()).toEqual(["galmee-pages-v0", "galmee-pages-v1"]);
  });
  it("copes with no Cache Storage", async () => {
    await expect(forgetPages(null)).resolves.toBeUndefined();
  });
});
