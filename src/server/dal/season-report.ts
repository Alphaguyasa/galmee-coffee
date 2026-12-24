import "server-only";
import { lastSeasonWindow, seasonWindow, type SeasonWindow } from "@/lib/advance-risk";
import { dayLastYear, seasonLots, seasonWeeks, sumGrades, type GradeLine, type Week } from "@/lib/season-report";
import { expensesByCategory, moveTotals } from "@/lib/galmee/cash-moves";
import { listCashMoves } from "./cash-moves";
import { getSeasonRules, listLots, listSeasons, periodReport } from "./coffee";

export type SeasonReportDTO = {
  window: SeasonWindow;
  weeks: (Week & { grades: GradeLine[] })[];
  grades: (GradeLine & { farmers: number; avgPrice: number })[];
  advanced: number;
  paid: number;
  /** What was written down as paid for the business in the season: transport, labour, sacks ... */
  expenses: { total: number; kinds: ReturnType<typeof expensesByCategory> };
  lots: ReturnType<typeof seasonLots>;
  /** The season before, up to the same day of the Ethiopian year. */
  before: { to: string; kg: number; amount: number; price: number | null };
};

const line = (g: GradeLine): GradeLine => ({ gradeId: g.gradeId, name: g.name, purchases: g.purchases, kg: g.kg, amount: g.amount });

/** The buying season so far, or the one before it (`last`): week by week, by grade, with the lots and last season beside it. */
export async function getSeasonReport(today: string, last: boolean): Promise<SeasonReportDTO> {
  const [seasons, rules] = await Promise.all([listSeasons(), getSeasonRules()]);
  const opened = seasons.map((s) => s.opensOn).filter((d) => d <= today).sort().at(-1) ?? null;
  const current = seasonWindow(today, opened, rules);
  const window = last ? lastSeasonWindow(current, rules) : current;
  const previous = lastSeasonWindow(window, rules);
  // Buying opened late last year or early this year: never past the end of that season.
  const sameDay = dayLastYear(window.to);
  const beforeTo = window.inSeason && sameDay < previous.to ? (sameDay > previous.from ? sameDay : previous.from) : previous.to;
  const [weeks, whole, before, lots, moves] = await Promise.all([
    Promise.all(seasonWeeks(window).map(async (w) => ({ ...w, grades: (await periodReport(w.from, w.to)).grades.map(line) }))),
    periodReport(window.from, window.to),
    periodReport(previous.from, beforeTo),
    listLots(),
    listCashMoves(window.from, window.to),
  ]);
  const b = sumGrades(before.grades);
  return {
    window,
    weeks,
    grades: whole.grades.map((g) => ({ ...line(g), farmers: g.farmers, avgPrice: g.avgPrice })),
    advanced: whole.advanced,
    paid: whole.paid,
    expenses: { total: moveTotals(moves).expenses, kinds: expensesByCategory(moves) },
    lots: seasonLots(lots, window),
    before: { to: beforeTo, kg: b.kg, amount: b.amount, price: b.price },
  };
}
