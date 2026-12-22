export type LotSale = { kg: number; amount: number; pricePerKg: number; margin: number };
type SaleLot = { status: "open" | "closed" | "dispatched"; kg: number; amount: number; purchases: number; sale: LotSale | null };

const cents = (n: number) => Math.round(n * 100) / 100;

/** Weight lost between the farmers' scale and the buyer's scale (drying, sorting); negative when the buyer weighed more. */
export function weightDifference(boughtKg: number, soldKg: number): number {
  return cents(boughtKg - soldKg);
}

/** What the sold lots brought in together, and how many lots left the warehouse without a recorded sale. */
export function saleSummary(lots: readonly SaleLot[]) {
  const sold = lots.flatMap((l) => (l.sale ? [l.sale] : []));
  return {
    soldLots: sold.length,
    soldAmount: cents(sold.reduce((sum, s) => sum + s.amount, 0)),
    margin: cents(sold.reduce((sum, s) => sum + s.margin, 0)),
    waiting: lots.filter((l) => l.status === "dispatched" && !l.sale).length,
  };
}
