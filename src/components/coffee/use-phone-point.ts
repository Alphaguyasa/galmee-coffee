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

/** A short text kept on this phone, or in memory while the app is open when the phone gives no storage. */
export function usePhoneValue(key: string): [string, (value: string) => void] {
  const saved = useSyncExternalStore(subscribe, () => read(key), () => "");
  const set = useCallback(
    (value: string) => {
      memory.set(key, value);
      try {
        localStorage.setItem(key, value);
      } catch {
        // Kept in memory above.
      }
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [saved, set];
}

/** The place this phone weighs at: chosen once and remembered on the phone, per business. A place closed since counts as none. */
export function usePhonePoint(tenantId: string, points: readonly PointOption[]): [string, (id: string) => void] {
  const [saved, set] = usePhoneValue(`galmee_coffee_point:${tenantId}`);
  return [points.some((p) => p.id === saved) ? saved : "", set];
}
