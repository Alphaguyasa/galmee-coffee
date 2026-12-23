import type { QueuedRow } from "@/lib/offline/purchase-queue";

/** A weighing already written down today, on the server or waiting on this phone. */
export type TodaysWeighing = { farmerId: string; grade: string; kg: number };

/** The same farmer, grade and weight a second time on one day is nearly always the same sacks written down twice. */
export function alreadyWeighed(now: { farmerId: string; grade: string; kg: number; day: string }, todays: { day: string; rows: readonly TodaysWeighing[] }, waiting: readonly QueuedRow[]): boolean {
  const same = (farmerId: string, grade: string, kg: number) => farmerId === now.farmerId && grade === now.grade && Math.round(kg * 100) === Math.round(now.kg * 100);
  // The list comes with the page; one kept from yesterday says nothing about today.
  if (todays.day === now.day && todays.rows.some((r) => same(r.farmerId, r.grade, r.kg))) return true;
  return waiting.some((r) => r.type === undefined && r.day === now.day && same(r.farmer, r.gradeName, r.kg));
}
