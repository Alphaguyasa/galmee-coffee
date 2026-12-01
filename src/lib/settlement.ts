/**
 * Season settlement for one farmer, summed from the statement lines the database
 * already priced (cf_farmer_statement). Voided lines never count. Sums are done in
 * whole cents so a long season does not drift.
 */
export type SettlementInput = {
  id: string;
  day: string; // YYYY-MM-DD (Gregorian, as stored)
  entry: "purchase" | "advance" | "payment";
  label: string | null;
  kg: number | null;
  price: number | null;
  credit: number;
  debit: number;
  voided: boolean;
};

export type SeasonWindow = { startsOn: string; endsOn: string; bonus: number };

export type Settlement = {
  /** Balance carried in from before the season (positive: the buyer owed the farmer). */
  opening: number;
  purchases: SettlementInput[];
  kg: number;
  bought: number;
  advanced: number;
  paid: number;
  /** opening + bought - advanced - paid */
  closing: number;
  bonus: number;
  /** What the buyer still has to hand over: closing + bonus (negative: the farmer owes). */
  toSettle: number;
};

const cents = (birr: number) => Math.round(birr * 100);

export function settleSeason(lines: SettlementInput[], season: SeasonWindow): Settlement {
  let opening = 0, bought = 0, advanced = 0, paid = 0, grams = 0;
  const purchases: SettlementInput[] = [];
  for (const l of lines) {
    if (l.voided || l.day > season.endsOn) continue;
    if (l.day < season.startsOn) {
      opening += cents(l.credit) - cents(l.debit);
      continue;
    }
    if (l.entry === "purchase") {
      bought += cents(l.credit);
      grams += Math.round((l.kg ?? 0) * 1000);
      purchases.push(l);
    } else if (l.entry === "advance") advanced += cents(l.debit);
    else paid += cents(l.debit);
  }
  purchases.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  // grams x cents-per-kg / 1000 = cents
  const bonus = Math.round((grams * cents(season.bonus)) / 1000);
  const closing = opening + bought - advanced - paid;
  return {
    opening: opening / 100, purchases, kg: grams / 1000, bought: bought / 100, advanced: advanced / 100, paid: paid / 100,
    closing: closing / 100, bonus: bonus / 100, toSettle: (closing + bonus) / 100,
  };
}
