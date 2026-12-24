export type LotCount = { id: string; kg: number; bookKg: number; note: string | null; by: string | null; at: string };
export type CountResult = { /** Kilos gone since the book; below zero when the scale showed more. */ missing: number; percent: number; tooMuch: boolean };

/** Drying in the store takes a little; more than this in one lot is worth asking about. */
const USUAL_PERCENT = 3;

export function countResult(c: Pick<LotCount, "kg" | "bookKg">): CountResult {
  const missing = Math.round((c.bookKg - c.kg) * 1000) / 1000;
  const percent = c.bookKg > 0 ? Math.round((Math.abs(missing) / c.bookKg) * 1000) / 10 : 0;
  return { missing, percent, tooMuch: missing > 0 && (c.bookKg > 0 ? (missing / c.bookKg) * 100 > USUAL_PERCENT : false) };
}
