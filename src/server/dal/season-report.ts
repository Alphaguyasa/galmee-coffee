import "server-only";
import { lastSeasonWindow, seasonWindow, type SeasonWindow } from "@/lib/advance-risk";
import { dayLastYear, seasonLots, seasonWeeks, sumGrades, type GradeLine, type Week } from "@/lib/season-report";
import { expensesByCategory, moveTotals } from "@/lib/galmee/cash-moves";
import { listCashMoves } from "./cash-moves";
import { kilosByFarmer, quietFarmers } from "@/lib/quiet-farmers";
import { createClient } from "@/lib/supabase/server";
import { getSeasonRules, listLots, listSeasons, periodReport, readAll, searchFarmers } from "./coffee";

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

/** The season asked for and the one before it, that one only until the same day while the season still runs. */
async function twoSeasons(today: string, last: boolean): Promise<{ window: SeasonWindow; previous: SeasonWindow; beforeTo: string }> {
  const [seasons, rules] = await Promise.all([listSeasons(), getSeasonRules()]);
  const opened = seasons.map((s) => s.opensOn).filter((d) => d <= today).sort().at(-1) ?? null;
  const current = seasonWindow(today, opened, rules);
  const window = last ? lastSeasonWindow(current, rules) : current;
  const previous = lastSeasonWindow(window, rules);
  // Buying opened late last year or early this year: never past the end of that season.
  const sameDay = dayLastYear(window.to);
  return { window, previous, beforeTo: window.inSeason && sameDay < previous.to ? (sameDay > previous.from ? sameDay : previous.from) : previous.to };
}

async function kilosBetween(from: string, to: string): Promise<Map<string, number>> {
  const supabase = await createClient();
  const rows = await readAll<{ farmer_id: string; kg: number | string }>(
    (a, b) => supabase.from("cf_purchases").select("farmer_id, kg").gte("purchased_on", from).lte("purchased_on", to).is("voided_at", null).order("id").range(a, b),
    100_000,
  );
  return kilosByFarmer(rows.map((r) => ({ farmerId: r.farmer_id, kg: Number(r.kg) })));
}

/** Farmers who brought coffee last season and bring nothing, or less than half, until the same day of this one. */
export async function getQuietFarmers(today: string) {
  const { window, previous, beforeTo } = await twoSeasons(today, false);
  const [{ rows }, before, now] = await Promise.all([searchFarmers("", true), kilosBetween(previous.from, beforeTo), kilosBetween(window.from, window.to)]);
  return { ...quietFarmers(rows, before, now), now: { from: window.from, to: window.to }, before: { from: previous.from, to: beforeTo } };
}

/** The buying season so far, or the one before it (`last`): week by week, by grade, with the lots and last season beside it. */
export async function getSeasonReport(today: string, last: boolean): Promise<SeasonReportDTO> {
  const { window, previous, beforeTo } = await twoSeasons(today, last);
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
