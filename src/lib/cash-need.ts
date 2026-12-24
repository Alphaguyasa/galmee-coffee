/** How much cash the next buying day will ask for, from what was handed to farmers on the days before. */
export type CashNeed = { days: number; usual: number; most: number };

const LOOK_AT = 5;

/**
 * The last five days on which farmers were given cash, not counting `today` (it is not over). The usual day is the one in
 * the middle, so a single big pay day does not decide it. Null with fewer than three such days: that says nothing yet.
 */
export function cashNeed(rows: readonly { day: string; amount: number; method: string }[], today: string): CashNeed | null {
  const perDay = new Map<string, number>();
  for (const r of rows) if (r.method === "cash" && r.day < today) perDay.set(r.day, (perDay.get(r.day) ?? 0) + Math.round(r.amount * 100));
  const last = [...perDay].sort(([a], [b]) => b.localeCompare(a)).slice(0, LOOK_AT).map(([, cents]) => cents).sort((a, b) => a - b);
  if (last.length < 3) return null;
  const mid = Math.floor(last.length / 2);
  const usual = last.length % 2 ? last[mid] : Math.round((last[mid - 1] + last[mid]) / 2);
  return { days: last.length, usual: usual / 100, most: last[last.length - 1] / 100 };
}
