"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { shouldWarm, warmPages } from "@/lib/offline/page-cache";

/**
 * While online, keeps the Today, Buy and Give money pages cached on the phone (at most once a
 * minute, on page changes and when the network comes back), so Buy opens from a
 * cold start with no network and shows the latest farmers and grades.
 */
export function PageWarmup() {
  const pathname = usePathname();
  const last = useRef<number | null>(null);

  useEffect(() => {
    function tryWarm() {
      if (!shouldWarm(last.current, Date.now(), navigator.onLine)) return;
      if (warmPages()) last.current = Date.now();
    }
    tryWarm();
    // The first visit installs the worker; warm as soon as it controls the page.
    navigator.serviceWorker?.addEventListener("controllerchange", tryWarm);
    window.addEventListener("online", tryWarm);
    return () => {
      navigator.serviceWorker?.removeEventListener("controllerchange", tryWarm);
      window.removeEventListener("online", tryWarm);
    };
  }, [pathname]);

  return null;
}
