"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { syncPlotAction } from "@/actions/plots";
import { syncMoneyAction, syncPurchaseAction } from "@/actions/coffee";
import { idbQueueStore } from "@/lib/offline/purchase-queue-db";
import {
  discard as discardRow,
  enqueue,
  retryFailed,
  rowsFor,
  syncQueue,
  type QueueOwner,
  type NewRowOfLogin,
  type QueuedRow,
  type SendResult,
} from "@/lib/offline/purchase-queue";

/** Sends one queued row; a lost login, a database that does not answer, or a business that may not record right now, waits like a lost network, so nothing is marked failed by mistake. */
async function send(row: QueuedRow): Promise<SendResult> {
  const result = row.type === "plot"
    ? await syncPlotAction({ farmer: row.farmer, lat: row.lat, lng: row.lng, hectares: row.hectares, name: row.name, accuracy: row.accuracy, clientRef: row.clientRef })
    : row.type === "money"
    ? await syncMoneyAction({ farmer: row.farmer, kind: row.kind, amount: row.amount, method: row.method, note: row.note, day: row.day, clientRef: row.clientRef })
    : await syncPurchaseAction({ farmer: row.farmer, grade: row.grade, kg: row.kg, price: row.price, moisture: row.moisture, day: row.day, clientRef: row.clientRef, point: row.point ?? "" });
  if (result.ok) return { ok: true };
  if (result.error === "not_logged_in" || result.error === "not_reached" || result.error === "locked") return { ok: false, network: true };
  return { ok: false, network: false, error: result.error };
}

const RETRY_MS = 30_000;

/**
 * The weighings and money this login has waiting on this phone. Syncs on mount, when the
 * phone comes back online, after every new row, and every half minute while something waits.
 */
export function usePurchaseQueue(owner: QueueOwner) {
  const [rows, setRows] = useState<QueuedRow[]>([]);
  const [syncing, setSyncing] = useState(false);
  const running = useRef(false);
  /** Asked for while one was running, for example the network coming back during a try that is about to fail. */
  const again = useRef(false);
  const { userId, tenantId } = owner;

  const refresh = useCallback(async () => {
    try {
      setRows(await rowsFor(idbQueueStore, { userId, tenantId }));
    } catch {
      // IndexedDB unavailable (private mode): the queue is simply empty.
    }
  }, [userId, tenantId]);

  const sync = useCallback(async () => {
    if (running.current || !navigator.onLine) {
      again.current = running.current;
      return refresh();
    }
    running.current = true;
    setSyncing(true);
    try {
      do {
        again.current = false;
        await syncQueue(idbQueueStore, { userId, tenantId }, send);
      } while (again.current);
    } catch {
      // Store errors leave the rows where they are for the next try.
    } finally {
      running.current = false;
      setSyncing(false);
      await refresh();
    }
  }, [userId, tenantId, refresh]);

  useEffect(() => {
    void sync();
    const onOnline = () => void sync();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [sync]);

  // The phone may say it has a network while nothing gets through, and nobody tells when it does: look again now and then.
  const waiting = !syncing && rows.some((r) => r.status === "pending");
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void sync(), RETRY_MS);
    return () => clearInterval(timer);
  }, [waiting, sync]);

  const add = useCallback(
    async (row: NewRowOfLogin) => {
      await enqueue(idbQueueStore, { ...row, userId, tenantId });
      await refresh();
    },
    [userId, tenantId, refresh],
  );

  const retry = useCallback(
    async (clientRef: string) => {
      await retryFailed(idbQueueStore, { userId, tenantId }, clientRef);
      await sync();
    },
    [userId, tenantId, sync],
  );

  const discard = useCallback(
    async (clientRef: string) => {
      await discardRow(idbQueueStore, { userId, tenantId }, clientRef);
      await refresh();
    },
    [userId, tenantId, refresh],
  );

  return { rows, syncing, add, sync, retry, discard };
}
