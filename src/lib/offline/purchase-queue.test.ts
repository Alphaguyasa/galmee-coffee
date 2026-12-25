import { describe, expect, it } from "vitest";
import {
  countOtherLogins,
  discard,
  enqueue,
  retryFailed,
  rowsFor,
  syncQueue,
  waitingDue,
  type QueuedRow,
  type QueueStore,
  type SendResult,
} from "./purchase-queue";

function memoryStore(): QueueStore & { rows: Map<string, QueuedRow> } {
  const rows = new Map<string, QueuedRow>();
  return {
    rows,
    put: async (row) => void rows.set(row.clientRef, row),
    remove: async (ref) => void rows.delete(ref),
    all: async () => [...rows.values()],
  };
}

const A = { userId: "user-a", tenantId: "tenant-1" };
const B = { userId: "user-b", tenantId: "tenant-1" };

function row(ref: string, owner = A) {
  return { clientRef: ref, ...owner, farmer: "f", farmerName: "F", grade: "g", gradeName: "G", kg: 10, price: 100, moisture: "", day: "2026-11-12" };
}

describe("offline purchase queue", () => {
  it("sends only the signed-in login's rows, oldest first, and removes them", async () => {
    const store = memoryStore();
    await enqueue(store, row("2"), 2);
    await enqueue(store, row("1"), 1);
    await enqueue(store, row("b1", B), 0);
    const seen: string[] = [];
    const summary = await syncQueue(store, A, async (r) => {
      seen.push(r.clientRef);
      return { ok: true };
    });
    expect(seen).toEqual(["1", "2"]);
    expect(summary).toEqual({ sent: 2, failed: 0, waiting: 0 });
    expect([...store.rows.keys()]).toEqual(["b1"]);
    expect(await countOtherLogins(store, A)).toBe(1);
  });

  it("stops on a network failure and keeps the rest in order", async () => {
    const store = memoryStore();
    await enqueue(store, row("1"), 1);
    await enqueue(store, row("2"), 2);
    await enqueue(store, row("3"), 3);
    let calls = 0;
    const summary = await syncQueue(store, A, async (): Promise<SendResult> => (++calls === 2 ? { ok: false, network: true } : { ok: true }));
    expect(summary).toEqual({ sent: 1, failed: 0, waiting: 2 });
    expect(calls).toBe(2);
    const left = await rowsFor(store, A);
    expect(left.map((r) => [r.clientRef, r.status, r.attempts])).toEqual([
      ["2", "pending", 1],
      ["3", "pending", 0],
    ]);
  });

  it("does not bring back a row discarded while it was being sent", async () => {
    const store = memoryStore();
    await enqueue(store, row("1"), 1);
    await enqueue(store, row("2"), 2);
    const refused = await syncQueue(store, A, async (r) => {
      await discard(store, A, r.clientRef); // logout in the middle of the send
      return r.clientRef === "1" ? { ok: false, network: false, error: "farmer_not_found" } : { ok: false, network: true };
    });
    expect(store.rows.size).toBe(0);
    expect(refused.failed).toBe(0);
  });

  it("treats a thrown error as offline", async () => {
    const store = memoryStore();
    await enqueue(store, row("1"));
    const summary = await syncQueue(store, A, async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(summary).toEqual({ sent: 0, failed: 0, waiting: 1 });
  });

  it("marks a refused row failed with its reason, skips it next time, and allows a retry", async () => {
    const store = memoryStore();
    await enqueue(store, row("1"), 1);
    await enqueue(store, row("2"), 2);
    const first = await syncQueue(store, A, async (r) => (r.clientRef === "1" ? { ok: false, network: false, error: "farmer_not_found" } : { ok: true }));
    expect(first).toEqual({ sent: 1, failed: 1, waiting: 0 });
    expect(store.rows.get("1")).toMatchObject({ status: "failed", error: "farmer_not_found" });

    let sentAgain = 0;
    await syncQueue(store, A, async () => (sentAgain++, { ok: true }));
    expect(sentAgain).toBe(0);

    await retryFailed(store, A, "1");
    const third = await syncQueue(store, A, async () => ({ ok: true }));
    expect(third).toEqual({ sent: 1, failed: 0, waiting: 0 });
    expect(store.rows.size).toBe(0);
  });

  it("sends a weighing of a phone with a wrong clock for today, once the clerk tries again", async () => {
    const store = memoryStore();
    await enqueue(store, { ...row("old"), day: "2015-01-01" });
    await enqueue(store, { ...row("gone"), day: "2026-11-20" }, 2);
    await syncQueue(store, A, async (r) => ({ ok: false, network: false, error: r.clientRef === "old" ? "bad_day" : "farmer_not_found" }));
    await retryFailed(store, A, "old");
    await retryFailed(store, A, "gone");
    expect([store.rows.get("old")?.day, store.rows.get("gone")?.day]).toEqual(["", "2026-11-20"]);
  });

  it("never lets one login retry or discard another login's rows", async () => {
    const store = memoryStore();
    await enqueue(store, row("b1", B));
    await store.put({ ...store.rows.get("b1")!, status: "failed", error: "x" });
    await retryFailed(store, A, "b1");
    await discard(store, A, "b1");
    expect(store.rows.get("b1")).toMatchObject({ status: "failed" });
    await discard(store, B, "b1");
    expect(store.rows.size).toBe(0);
  });

  it("sends a payment only after the weighing it pays for, and keeps both when the network drops", async () => {
    const store = memoryStore();
    await enqueue(store, row("w"), 1);
    await enqueue(store, money("p", 1000), 2);
    const seen: string[] = [];
    const down = await syncQueue(store, A, async (r) => (seen.push(r.clientRef), { ok: false, network: true }));
    expect(down).toEqual({ sent: 0, failed: 0, waiting: 2 });
    await syncQueue(store, A, async (r) => (seen.push(r.clientRef), { ok: true }));
    expect(seen).toEqual(["w", "w", "p"]);
    expect(store.rows.size).toBe(0);
  });
});

function money(ref: string, amount: number, farmer = "f") {
  return { type: "money" as const, clientRef: ref, ...A, farmer, farmerName: "F", kind: "payment" as const, amount, method: "cash", note: "", day: "2026-11-12" };
}

describe("waitingDue", () => {
  it("adds waiting coffee and takes off waiting money, for this farmer and only what was not refused", async () => {
    const store = memoryStore();
    await enqueue(store, { ...row("w"), kg: 10.55, price: 95.55 });
    await enqueue(store, money("p", 500.1));
    await enqueue(store, money("other", 70, "g"));
    await enqueue(store, money("refused", 99));
    await store.put({ ...store.rows.get("refused")!, status: "failed", error: "overpayment" });
    expect(waitingDue(await rowsFor(store, A), "f")).toBe(507.95);
    expect(waitingDue([], "f")).toBe(0);
    // A field is no money.
    const { clientRef, userId, tenantId, farmer, farmerName, day } = row("field");
    await enqueue(store, { type: "plot", clientRef, userId, tenantId, farmer, farmerName, day, lat: 7.1, lng: 38.5, hectares: 2, name: "", accuracy: null });
    expect(waitingDue(await rowsFor(store, A), "f")).toBe(507.95);
  });
});
