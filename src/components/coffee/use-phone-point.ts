"use client";

import { useCallback, useSyncExternalStore } from "react";

export type PointOption = { id: string; name: string };

const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Holds the choice when the phone gives no storage, so it still lasts while the app is open. */
const memory = new Map<string, string>();

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
}

/** The place this phone weighs at: chosen once and remembered on the phone, per business. A place closed since counts as none. */
export function usePhonePoint(tenantId: string, points: readonly PointOption[]): [string, (id: string) => void] {
  const key = `galmee_coffee_point:${tenantId}`;
  const saved = useSyncExternalStore(subscribe, () => read(key), () => "");
  const set = useCallback(
    (id: string) => {
      memory.set(key, id);
      try {
        localStorage.setItem(key, id);
      } catch {
        // Kept in memory above.
      }
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [points.some((p) => p.id === saved) ? saved : "", set];
}
