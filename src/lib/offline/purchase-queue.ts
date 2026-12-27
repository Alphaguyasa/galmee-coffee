/**
 * Offline queue for weighings, money given to farmers and their fields: the sync rules, kept free of IndexedDB so they
 * can be tested. The Dexie store implements `QueueStore`.
 *
 * Rules:
 * - Every row carries the user and tenant it was weighed under. A shared phone
 *   only ever sends the rows of the login that is signed in now.
 * - Rows go oldest first. `client_ref` makes a resend safe: the server returns
 *   the weighing already recorded instead of a second one.
 * - Weighings and money share one line, so a payment never reaches the server
 *   before the weighing it pays for.
 * - "Not allowed to record right now" (unpaid or held business) and a database
 *   that does not answer say nothing about the row: like a network failure, it waits.
 * - A network failure stops the run and keeps the row for the next try.
 *   A refusal from the server (farmer removed, bad figure) marks the row failed
 *   with its reason so the clerk can see it; it is never retried silently.
 */

type QueuedBase = {
  clientRef: string;
  userId: string;
  tenantId: string;
  farmer: string;
  farmerName: string;
  /** Addis Ababa calendar day it happened (YYYY-MM-DD); empty: the day it is sent. */
  day: string;
  createdAt: number;
  status: "pending" | "failed";
  attempts: number;
  error?: string;
};

export type QueuedPurchase = QueuedBase & {
  /** Missing on every weighing, also those queued before money could be. */
  type?: undefined;
  grade: string;
  gradeName: string;
  kg: number;
  price: number;
  moisture: string;
  /** The place it was weighed at; missing on rows queued before places existed or when none was chosen. */
  point?: string;
};

export type QueuedMoney = QueuedBase & {
  type: "money";
  kind: "payment" | "advance";
  amount: number;
  method: string;
  note: string;
};

/** A field of a farmer, found by the phone where there is no network. */
export type QueuedPlot = QueuedBase & { type: "plot"; lat: number; lng: number; hectares: number | null; name: string; accuracy: number | null };

export type QueuedRow = QueuedPurchase | QueuedMoney | QueuedPlot;

type Fresh<T> = T extends QueuedRow ? Omit<T, "status" | "attempts" | "createdAt"> : never;
/** A row as the form hands it over, before the queue stamps it. */
export type NewRow = Fresh<QueuedRow>;
type Unowned<T> = T extends NewRow ? Omit<T, "userId" | "tenantId"> : never;
export type NewRowOfLogin = Unowned<NewRow>;

export type QueueOwner = { userId: string; tenantId: string };

export interface QueueStore {
  put(row: QueuedRow): Promise<void>;
  remove(clientRef: string): Promise<void>;
  /** All rows, any owner. */
  all(): Promise<QueuedRow[]>;
}

export type SendResult = { ok: true } | { ok: false; network: true } | { ok: false; network: false; error: string };

export type SyncSummary = { sent: number; failed: number; waiting: number };

export function belongsTo(row: QueuedRow, owner: QueueOwner) {
  return row.userId === owner.userId && row.tenantId === owner.tenantId;
}

/** Rows of this login, oldest first. */
export async function rowsFor(store: QueueStore, owner: QueueOwner) {
  const rows = await store.all();
  return rows.filter((r) => belongsTo(r, owner)).sort((a, b) => a.createdAt - b.createdAt);
}

/** Rows weighed under another login on this phone; they wait for that login. */
export async function countOtherLogins(store: QueueStore, owner: QueueOwner) {
  const rows = await store.all();
  return rows.filter((r) => !belongsTo(r, owner)).length;
}

export async function enqueue(store: QueueStore, row: NewRow, now = Date.now()) {
  await store.put({ ...row, status: "pending", attempts: 0, createdAt: now });
}

async function stillQueued(store: QueueStore, clientRef: string) {
  return (await store.all()).some((r) => r.clientRef === clientRef);
}

/** Sends this login's pending rows in order. Failed rows stay until a clerk retries or discards them. */
export async function syncQueue(store: QueueStore, owner: QueueOwner, send: (row: QueuedRow) => Promise<SendResult>): Promise<SyncSummary> {
  const rows = await rowsFor(store, owner);
  let sent = 0;
  let failed = rows.filter((r) => r.status === "failed").length;
  const pending = rows.filter((r) => r.status === "pending");

  for (let i = 0; i < pending.length; i++) {
    const row = pending[i];
    let result: SendResult;
    try {
      result = await send(row);
    } catch {
      result = { ok: false, network: true };
    }
    if (result.ok) {
      await store.remove(row.clientRef);
      sent++;
    } else if (!(await stillQueued(store, row.clientRef))) {
      // Discarded while it was being sent (e.g. logout): never bring it back.
      continue;
    } else if (result.network) {
      await store.put({ ...row, attempts: row.attempts + 1 });
      return { sent, failed, waiting: pending.length - i };
    } else {
      await store.put({ ...row, status: "failed", attempts: row.attempts + 1, error: result.error });
      failed++;
    }
  }
  return { sent, failed, waiting: 0 };
}

/**
 * Puts a failed row back in line (after the clerk fixed the cause, e.g. re-activated the farmer). A day the server refused
 * came from a phone whose clock was wrong (an empty battery sets it years back): nothing on the phone can say the right
 * one, so the row goes without a day and counts today, instead of being refused for ever.
 */
export async function retryFailed(store: QueueStore, owner: QueueOwner, clientRef: string) {
  const row = (await rowsFor(store, owner)).find((r) => r.clientRef === clientRef);
  if (row && row.status === "failed") await store.put({ ...row, status: "pending", error: undefined, day: row.error === "bad_day" ? "" : row.day });
}

/** Removes a row of this login only; another login's rows can never be discarded from here. */
export async function discard(store: QueueStore, owner: QueueOwner, clientRef: string) {
  const row = (await rowsFor(store, owner)).find((r) => r.clientRef === clientRef);
  if (row) await store.remove(clientRef);
}

/** What this phone's waiting rows change in a farmer's balance: coffee adds to what is due, money takes from it. */
export function waitingDue(rows: readonly QueuedRow[], farmer: string): number {
  const cents = rows
    .filter((r) => r.farmer === farmer && r.status === "pending")
    .reduce((sum, r) => sum + (r.type === "plot" ? 0 : r.type === "money" ? -Math.round(r.amount * 100) : Math.round((Math.round(r.kg * 100) * Math.round(r.price * 100)) / 100)), 0);
  return cents / 100;
}
