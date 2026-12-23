/** What a lot must bring: the price per kilo below which it loses money, and what is left at the price a buyer offers. */
export type PriceInput = { kg: number; paid: number; costs: number; lossPercent: number; offer: number | null };
export type PriceAnswer = { sellKg: number; breakEven: number; margin: number | null };

export function reckonPrice({ kg, paid, costs, lossPercent, offer }: PriceInput): PriceAnswer | null {
  const sellKg = Math.round(kg * (100 - lossPercent)) / 100;
  if (!(sellKg > 0) || costs < 0 || lossPercent < 0) return null;
  const all = Math.round((paid + costs) * 100);
  return {
    sellKg,
    // Rounded up: at this price nothing is lost.
    breakEven: Math.ceil(Number((all / sellKg).toFixed(6))) / 100,
    margin: offer === null ? null : (Math.round(offer * sellKg * 100) - all) / 100,
  };
}

/** How much lighter this business's lots were at the buyer's scale, in percent of all sold lots; null before the first sale. */
export function usualLoss(lots: readonly { kg: number; sale: { kg: number } | null }[]): number | null {
  const sold = lots.filter((l) => l.sale && l.kg > 0);
  const bought = sold.reduce((n, l) => n + l.kg, 0);
  if (bought <= 0) return null;
  const lost = bought - sold.reduce((n, l) => n + (l.sale?.kg ?? 0), 0);
  return Math.min(99, Math.max(0, Math.round((lost / bought) * 1000) / 10));
}
