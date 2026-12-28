/**
 * Season settlement for one farmer, summed from the statement lines the database
 * already priced (cf_farmer_statement). Voided lines never count. Sums are done in
 * whole cents so a long season does not drift.
 */
export type SettlementInput = {
  id: string;
  day: string; // YYYY-MM-DD (Gregorian, as stored)
  entry: "purchase" | "advance" | "payment" | "bonus";
  label: string | null;
  kg: number | null;
  price: number | null;
  credit: number;
  debit: number;
  voided: boolean;
};

/** `name` tells the bonus of this season from that of another one on the account. */
export type SeasonWindow = { startsOn: string; endsOn: string; bonus: number; name?: string };

export type Settlement = {
  /** Balance carried in from before the season (positive: the buyer owed the farmer). */
  opening: number;
  purchases: SettlementInput[];
  kg: number;
  bought: number;
  advanced: number;
  /** In the season, and after it for what the season left open. */
  paid: number;
  /** Bonus of an earlier season that came on the account in this one. */
  earlierBonus: number;
  /** opening + bought + earlierBonus - advanced - paid */
  closing: number;
  /** As it was put on the account; before that, what the kilos earn. */
  bonus: number;
  /** What the buyer still has to hand over: closing + bonus (negative: the farmer owes). */
  toSettle: number;
};

const cents = (birr: number) => Math.round(birr * 100);

export function settleSeason(lines: SettlementInput[], season: SeasonWindow): Settlement {
  let opening = 0, bought = 0, advanced = 0, paid = 0, grams = 0, earlier = 0, paidLater = 0;
  let credited: number | null = null;
  const purchases: SettlementInput[] = [];
  for (const l of lines) {
    if (l.voided) continue;
    // It comes on the account after the season, but it belongs to it.
    if (l.entry === "bonus" && l.label !== null && l.label === season.name) {
      credited = (credited ?? 0) + cents(l.credit);
      continue;
    }
    if (l.day > season.endsOn) {
      if (l.entry === "payment") paidLater += cents(l.debit);
      continue;
    }
    if (l.day < season.startsOn) {
      opening += cents(l.credit) - cents(l.debit);
      continue;
    }
    if (l.entry === "purchase") {
      bought += cents(l.credit);
      grams += Math.round((l.kg ?? 0) * 1000);
      purchases.push(l);
    } else if (l.entry === "bonus") earlier += cents(l.credit);
    else if (l.entry === "advance") advanced += cents(l.debit);
    else paid += cents(l.debit);
  }
  purchases.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  // grams x cents-per-kg / 1000 = cents
  const bonus = credited ?? Math.round((grams * cents(season.bonus)) / 1000);
  // Farmers are paid the rest, and the bonus, when the season is over. That money first settles what this season left open;
  // whatever is above it was for coffee brought later.
  paid += Math.min(paidLater, Math.max(0, opening + bought + earlier - advanced - paid + bonus));
  const closing = opening + bought + earlier - advanced - paid;
  return {
    opening: opening / 100, purchases, kg: grams / 1000, bought: bought / 100, earlierBonus: earlier / 100, advanced: advanced / 100, paid: paid / 100,
    closing: closing / 100, bonus: bonus / 100, toSettle: (closing + bonus) / 100,
  };
}
