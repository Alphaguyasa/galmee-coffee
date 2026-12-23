import type { SeasonWindow } from "./advance-risk";
import { addDays } from "./day";
import { ethiopianToJdn, jdnToGregorian, parseGregorian, toEthiopian } from "./ethiopian-date";

export type Week = { from: string; to: string };
export type GradeLine = { gradeId: string; name: string; purchases: number; kg: number; amount: number };
export type WeekLine = Week & { purchases: number; kg: number; amount: number; /** Null in a week without coffee. */ price: number | null };

const cents = (n: number) => Math.round(n * 100) / 100;
const grams = (n: number) => Math.round(n * 1000) / 1000;

/** The buying window in weeks of seven days from its first day; the last one ends with the window. */
export function seasonWeeks({ from, to }: Pick<SeasonWindow, "from" | "to">): Week[] {
  const weeks: Week[] = [];
  for (let start = from; start <= to; start = addDays(start, 7)) {
    const end = addDays(start, 6);
    weeks.push({ from: start, to: end < to ? end : to });
  }
  return weeks;
}

/** What was bought together, of every grade or only of `grade`. */
export function sumGrades(lines: readonly GradeLine[], grade?: string): { purchases: number; kg: number; amount: number; price: number | null } {
  const some = grade ? lines.filter((l) => l.gradeId === grade) : lines;
  const kg = grams(some.reduce((n, l) => n + l.kg, 0));
  const amount = cents(some.reduce((n, l) => n + l.amount, 0));
  return { purchases: some.reduce((n, l) => n + l.purchases, 0), kg, amount, price: kg > 0 ? cents(amount / kg) : null };
}

export const weekLines = (weeks: readonly (Week & { grades: readonly GradeLine[] })[], grade?: string): WeekLine[] =>
  weeks.map((w) => ({ from: w.from, to: w.to, ...sumGrades(w.grades, grade) }));

/** The same Ethiopian day one year earlier; Pagume 6 becomes Pagume 5. */
export function dayLastYear(day: string): string {
  const e = toEthiopian(parseGregorian(day));
  const g = jdnToGregorian(ethiopianToJdn({ year: e.year - 1, month: e.month, day: e.month === 13 ? Math.min(e.day, 5) : e.day }));
  return `${g.year}-${String(g.month).padStart(2, "0")}-${String(g.day).padStart(2, "0")}`;
}

/** How far this figure is from last season's, in whole percent; null when there is nothing to compare with. */
export const changePercent = (now: number, before: number): number | null => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

type SeasonLot = { openedOn: string; status: string; kg: number; amount: number; sale: { kg: number; amount: number; margin: number } | null };

/** The lots opened in the window: what is sold, with what is left after the farmers' price, and what is not sold yet. */
export function seasonLots(lots: readonly SeasonLot[], { from, to }: Pick<SeasonWindow, "from" | "to">) {
  const mine = lots.filter((l) => l.openedOn >= from && l.openedOn <= to);
  const sold = mine.filter((l) => l.sale);
  const open = mine.filter((l) => !l.sale && l.kg > 0);
  return {
    sold: sold.length,
    soldKg: grams(sold.reduce((n, l) => n + (l.sale?.kg ?? 0), 0)),
    soldAmount: cents(sold.reduce((n, l) => n + (l.sale?.amount ?? 0), 0)),
    margin: cents(sold.reduce((n, l) => n + (l.sale?.margin ?? 0), 0)),
    unsold: open.length,
    unsoldKg: grams(open.reduce((n, l) => n + l.kg, 0)),
    unsoldCost: cents(open.reduce((n, l) => n + l.amount, 0)),
  };
}
