import { dayPeriod, monthPeriod, untilToday, weekPeriod } from "@/lib/galmee/eth-calendar";

export const PERIODS = ["today", "week", "month"] as const;
export type Period = (typeof PERIODS)[number];

/** How far back a report goes: three years of months, and as many steps of days and weeks. */
export const MAX_BACK = 39;

/** Steps back from the current day, week or month; anything odd is the current one. */
export function stepsBack(raw: string | null | undefined): number {
  const n = Number(raw ?? 0);
  return Number.isInteger(n) && n > 0 ? Math.min(n, MAX_BACK) : 0;
}

/** Date range for a report: a day, a week from Monday, or an Ethiopian month, `back` steps before the current one. The current one ends today. */
export function periodRange(period: Period, today: string, back = 0): { from: string; to: string } {
  const whole = { today: dayPeriod, week: weekPeriod, month: monthPeriod }[period](today, -back);
  const { fromDay, toDay } = untilToday(whole, today);
  return { from: fromDay, to: toDay };
}

/** Quotes a CSV cell and defuses spreadsheet formulas in names typed by users. */
export function csvCell(value: string | number): string {
  const text = String(value);
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
