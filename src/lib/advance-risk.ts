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
  /** Kilos this farmer brought last season. */
  lastSeasonKg: number;
  /** Kilos still expected this season: last season's kilos × the share of last season still to come. Null off-season or without last season. */
  expectedKg: number | null;
  /** Advance left at season end if the expected kilos come in at this season's price (positive = still owed). Null when not forecast. */
  projected: number | null;
};

export type RiskBoard = {
  rows: RiskRow[];
  /** Share of last season's kilos that came after today's date last year (the season curve), or null. */
  shareRemaining: number | null;
  outstanding: number;
  underwaterAmount: number;
  underwaterFarmers: number;
};

/** How a business buys: its usual season (Ethiopian month and day) and after how many days without coffee an owing farmer counts as quiet. */
export type SeasonRules = { fromMonth: number; fromDay: number; toMonth: number; toDay: number; quietDays: number };
/** Used until the owner sets their own: Meskerem 1 to Yekatit 30, 14 days. */
export const DEFAULT_RULES: SeasonRules = { fromMonth: 1, fromDay: 1, toMonth: 6, toDay: 30, quietDays: 14 };

const pad = (n: number) => String(n).padStart(2, "0");
const isoOfJdn = (jdn: number) => {
  const g = jdnToGregorian(jdn);
  return `${g.year}-${pad(g.month)}-${pad(g.day)}`;
};
const jdn = (day: string) => gregorianToJdn(parseGregorian(day));
const cents = (n: number) => Math.round(n * 100) / 100;

const ethDay = (year: number, month: number, day: number) => isoOfJdn(ethiopianToJdn({ year, month, day }));

/**
 * The buying season `today` falls in, by the business's own rules (Meskerem 1 to Yekatit 30 unless changed).
 * Outside it the window is the season that closed last (the carryover list): this year's once it is over, last
 * year's while this year's has not begun. A season start the owner recorded (`opensOn`, the day buying opened)
 * wins over the usual first day when it falls inside that season and not after today.
 */
export function seasonWindow(today: string, opensOn?: string | null, rules: SeasonRules = DEFAULT_RULES): SeasonWindow {
  const { year: now } = toEthiopian(parseGregorian(today));
  const first = (year: number) => ethDay(year, rules.fromMonth, rules.fromDay);
  // Buying can open early: then the season has begun although its usual first day is still to come.
  const openedEarly = Boolean(opensOn && opensOn >= ethDay(now, 1, 1) && opensOn <= today);
  const year = today < first(now) && !openedEarly ? now - 1 : now;
  const usual = first(year);
  const last = ethDay(year, rules.toMonth, rules.toDay);
  const from = opensOn && opensOn >= ethDay(year, 1, 1) && opensOn <= today && opensOn <= last ? opensOn : usual;
  const inSeason = today <= last;
  return { from, to: inSeason ? today : last, inSeason };
}

/** The usual buying window one Ethiopian year earlier. */
export function lastSeasonWindow(window: SeasonWindow, rules: SeasonRules = DEFAULT_RULES): SeasonWindow {
  const { year } = toEthiopian(parseGregorian(window.from));
  return { from: ethDay(year - 1, rules.fromMonth, rules.fromDay), to: ethDay(year - 1, rules.toMonth, rules.toDay), inSeason: false };
}

/** Today's place on last season's curve: the share of last season's kilos bought after this Ethiopian day. */
export function shareOfSeasonRemaining(lastSeason: RiskPurchase[], today: string): number | null {
  const total = lastSeason.reduce((s, p) => s + p.kg, 0);
  if (total <= 0) return null;
  const e = toEthiopian(parseGregorian(today));
  const sameDayLastYear = isoOfJdn(ethiopianToJdn({ year: e.year - 1, month: e.month, day: Math.min(e.day, 30) }));
  const after = lastSeason.filter((p) => p.day > sameDayLastYear).reduce((s, p) => s + p.kg, 0);
  return after / total;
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
  stallDays = DEFAULT_RULES.quietDays,
  lastSeason = [],
}: {
  farmers: RiskFarmer[];
  purchases: RiskPurchase[];
  advances: RiskAdvance[];
  today: string;
  window: SeasonWindow;
  stallDays?: number;
  /** Every weighing of last season (all farmers), for the season curve and each farmer's last-season kilos. */
  lastSeason?: RiskPurchase[];
}): RiskBoard {
  const inWindow = (d: string) => d >= window.from && d <= window.to;
  const shareRemaining = window.inSeason ? shareOfSeasonRemaining(lastSeason, today) : null;
  const seasonKg = purchases.filter((p) => inWindow(p.day)).reduce((s, p) => s + p.kg, 0);
  const seasonValue = purchases.filter((p) => inWindow(p.day)).reduce((s, p) => s + p.amount, 0);
  const overallPrice = seasonKg > 0 ? seasonValue / seasonKg : null;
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

    const lastSeasonKg = lastSeason.filter((p) => p.farmerId === f.id).reduce((s, p) => s + p.kg, 0);
    const price = avgPrice > 0 ? avgPrice : overallPrice;
    const expectedKg = shareRemaining !== null && lastSeasonKg > 0 ? Math.round(lastSeasonKg * shareRemaining * 10) / 10 : null;
    const projected = expectedKg !== null && price ? cents(outstanding - expectedKg * price) : null;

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
      lastSeasonKg,
      expectedKg,
      projected,
    });
  }
  // In season, farmers who will still owe at season end come first (biggest shortfall first),
  // while a visit can still change it; then the quiet ones; then by amount.
  const shortfall = (r: RiskRow) => (r.projected !== null && r.projected > 0 ? r.projected : 0);
  rows.sort(
    (a, b) =>
      shortfall(b) - shortfall(a) ||
      Number(b.underwater) - Number(a.underwater) ||
      b.outstanding - a.outstanding ||
      a.no - b.no,
  );
  const under = rows.filter((r) => r.underwater);
  return {
    rows,
    shareRemaining,
    outstanding: cents(rows.reduce((s, r) => s + r.outstanding, 0)),
    underwaterAmount: cents(under.reduce((s, r) => s + r.outstanding, 0)),
    underwaterFarmers: under.length,
  };
}

/** A statement line as the farmer page has it. */
export type RiskStatementLine = { day: string; entry: "purchase" | "advance" | "payment" | "bonus"; kg: number | null; credit: number; voided: boolean };

/** The same risk numbers for one farmer, from their statement lines; null when they owe nothing. */
export function farmerRisk({
  farmer,
  lines,
  today,
  window,
  stallDays = DEFAULT_RULES.quietDays,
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
