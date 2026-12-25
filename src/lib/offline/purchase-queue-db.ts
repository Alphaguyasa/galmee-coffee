"use client";

import Dexie, { type Table } from "dexie";
import { askToKeep } from "@/lib/galmee/keep-storage";
import type { QueuedRow, QueueStore } from "./purchase-queue";

class QueueDb extends Dexie {
  purchases!: Table<QueuedRow, string>;
  constructor() {
    super("galmee-coffee-queue");
    this.version(1).stores({ purchases: "clientRef, createdAt, [userId+tenantId]" });
  }
}

let db: QueueDb | null = null;
function open() {
  db ??= new QueueDb();
  return db;
}

/** The queue of weighings and money in IndexedDB on this phone. */
export const idbQueueStore: QueueStore = {
  put: async (row) => {
    await open().purchases.put(row);
    askToKeep();
  },
  remove: async (ref) => void (await open().purchases.delete(ref)),
  all: () => open().purchases.toArray(),
};

/** Wipes the queue (logout after the clerk confirmed losing unsent rows). */
export async function clearQueue() {
  await open().purchases.clear();
}
