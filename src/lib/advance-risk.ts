import { ethiopianToJdn, jdnToGregorian, parseGregorian, toEthiopian, gregorianToJdn } from "./ethiopian-date";

/** A farmer with the running balance from `cf_farmer_balances` (negative due = advance not yet covered). */
export type RiskFarmer = { id: string; no: number; name: string; kebele: string; due: number };
/** A weighing that was not voided. */
export type RiskPurchase = { farmerId: string; day: string; kg: number; amount: number };
/** An advance that was not voided (payments against coffee are not advances). */
export type RiskAdvance = { farmerId: string; day: string };

export type SeasonWindow = { from: string; to: string; inSeason: boolean };

export type RiskRow = {
  farmerId: string;
  no: number;
  name: string;
  kebele: string;
  /** Advance not yet covered by coffee, in birr (from the same balance as the statement). */
  outstanding: number;
  kgSeason: number;
  valueSeason: number;
  lastDelivery: string | null;
  /** Days since the last delivery, the last advance, or the season start, whichever is latest. */
  daysStale: number;
  /** Median kg per week over the weeks this farmer delivered this season. */
  weeklyKg: number | null;
  /** Outstanding ÷ (weekly kg × this season's average price), null without deliveries. */
  weeksToRecover: number | null;
  underwater: boolean;
};

export type RiskBoard = {
  rows: RiskRow[];
  outstanding: number;
  underwaterAmount: number;
  underwaterFarmers: number;
};

export const DEFAULT_STALL_DAYS = 14;

const pad = (n: number) => String(n).padStart(2, "0");
const isoOfJdn = (jdn: number) => {
  const g = jdnToGregorian(jdn);
  return `${g.year}-${pad(g.month)}-${pad(g.day)}`;
};
const jdn = (day: string) => gregorianToJdn(parseGregorian(day));
const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * The buying season `today` falls in: Meskerem 1 to Yekatit 30 of the Ethiopian year.
 * After Yekatit the season is over and the window is the one just closed (the carryover list).
 * A season start the owner recorded (`opensOn`, the day buying opened) wins over Meskerem 1
 * when it falls inside that Ethiopian year and not after today.
 */
export function seasonWindow(today: string, opensOn?: string | null): SeasonWindow {
  const { year, month } = toEthiopian(parseGregorian(today));
  const meskerem1 = isoOfJdn(ethiopianToJdn({ year, month: 1, day: 1 }));
  const yekatit30 = isoOfJdn(ethiopianToJdn({ year, month: 6, day: 30 }));
  const from = opensOn && opensOn >= meskerem1 && opensOn <= today && opensOn <= yekatit30 ? opensOn : meskerem1;
  const inSeason = month <= 6;
  return { from, to: inSeason ? today : yekatit30, inSeason };
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Advance risk per farmer who still owes an advance: how much, how long since coffee or
 * money last moved, and how many weeks of their usual deliveries it takes to cover it.
 * Underwater = owes and nothing moved for more than `stallDays`. Underwater first, then
 * the biggest amounts.
 */
export function advanceRisk({
  farmers,
  purchases,
  advances,
  today,
  window,
  stallDays = DEFAULT_STALL_DAYS,
}: {
  farmers: RiskFarmer[];
  purchases: RiskPurchase[];
  advances: RiskAdvance[];
  today: string;
  window: SeasonWindow;
  stallDays?: number;
}): RiskBoard {
  const inWindow = (d: string) => d >= window.from && d <= window.to;
  const rows: RiskRow[] = [];
  for (const f of farmers) {
    const outstanding = cents(Math.max(0, -f.due));
    if (outstanding <= 0) continue;
    const mine = purchases.filter((p) => p.farmerId === f.id && inWindow(p.day));
    const kgSeason = mine.reduce((s, p) => s + p.kg, 0);
    const valueSeason = cents(mine.reduce((s, p) => s + p.amount, 0));
    const lastDelivery = mine.reduce<string | null>((m, p) => (m === null || p.day > m ? p.day : m), null);
    const lastAdvance = advances
      .filter((a) => a.farmerId === f.id && a.day <= today)
      .reduce<string | null>((m, a) => (m === null || a.day > m ? a.day : m), null);
    const since = [lastDelivery, lastAdvance, window.from].filter((d): d is string => d !== null).sort().at(-1)!;
    const daysStale = Math.max(0, jdn(today) - jdn(since));

    const weekly = new Map<number, number>();
    for (const p of mine) {
      const w = Math.floor((jdn(p.day) - jdn(window.from)) / 7);
      weekly.set(w, (weekly.get(w) ?? 0) + p.kg);
    }
    const weeklyKg = median([...weekly.values()]);
    const avgPrice = kgSeason > 0 ? valueSeason / kgSeason : 0;
    const weeksToRecover = weeklyKg && avgPrice > 0 ? Math.round((outstanding / (weeklyKg * avgPrice)) * 10) / 10 : null;

    rows.push({
      farmerId: f.id,
      no: f.no,
      name: f.name,
      kebele: f.kebele,
      outstanding,
      kgSeason,
      valueSeason,
      lastDelivery,
      daysStale,
      weeklyKg,
      weeksToRecover,
      underwater: daysStale > stallDays,
    });
  }
  rows.sort((a, b) => Number(b.underwater) - Number(a.underwater) || b.outstanding - a.outstanding || a.no - b.no);
  const under = rows.filter((r) => r.underwater);
  return {
    rows,
    outstanding: cents(rows.reduce((s, r) => s + r.outstanding, 0)),
    underwaterAmount: cents(under.reduce((s, r) => s + r.outstanding, 0)),
    underwaterFarmers: under.length,
  };
}

/** A statement line as the farmer page has it. */
export type RiskStatementLine = { day: string; entry: "purchase" | "advance" | "payment"; kg: number | null; credit: number; voided: boolean };

/** The same risk numbers for one farmer, from their statement lines; null when they owe nothing. */
export function farmerRisk({
  farmer,
  lines,
  today,
  window,
  stallDays = DEFAULT_STALL_DAYS,
}: {
  farmer: RiskFarmer;
  lines: RiskStatementLine[];
  today: string;
  window: SeasonWindow;
  stallDays?: number;
}): RiskRow | null {
  const live = lines.filter((l) => !l.voided);
  const board = advanceRisk({
    farmers: [farmer],
    purchases: live
      .filter((l) => l.entry === "purchase" && l.kg !== null)
      .map((l) => ({ farmerId: farmer.id, day: l.day, kg: l.kg ?? 0, amount: l.credit })),
    advances: live.filter((l) => l.entry === "advance").map((l) => ({ farmerId: farmer.id, day: l.day })),
    today,
    window,
    stallDays,
  });
  return board.rows[0] ?? null;
}
