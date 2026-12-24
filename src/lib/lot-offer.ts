import type { LotSale } from "@/lib/lot-sale";

type Lot = { grade: string; openedOn: string; sale: LotSale | null };

/** What the last sold lot of each grade brought for a kilo: the price an offer starts from. */
export function lastSoldPrices(lots: readonly Lot[]): { grade: string; price: number }[] {
  const last = new Map<string, { day: string; price: number }>();
  for (const l of lots) {
    const price = l.sale?.pricePerKg ?? 0;
    if (price > 0 && l.openedOn >= (last.get(l.grade)?.day ?? "")) last.set(l.grade, { day: l.openedOn, price });
  }
  return [...last].map(([grade, { price }]) => ({ grade, price })).sort((a, b) => a.grade.localeCompare(b.grade));
}
