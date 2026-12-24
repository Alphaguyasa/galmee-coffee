export type QuietFarmer = { id: string; no: number; name: string; kebele: string; phone: string | null; due: number; /** Kilos last season until the same day. */ before: number; now: number };

const kilos = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Farmers who brought coffee last season and until the same day of this one nothing, or less than half. The biggest gap
 * first: that is who to call. Farmers taken off the list are left out.
 */
export function quietFarmers(farmers: readonly { id: string; no: number; name: string; kebele: string; phone: string | null; due: number; active: boolean }[], before: ReadonlyMap<string, number>, now: ReadonlyMap<string, number>): { rows: QuietFarmer[]; gone: number; missing: number } {
  const rows = farmers
    .filter((f) => f.active)
    .map(({ id, no, name, kebele, phone, due }) => ({ id, no, name, kebele, phone, due, before: kilos(before.get(id) ?? 0), now: kilos(now.get(id) ?? 0) }))
    .filter((f) => f.before > 0 && f.now < f.before / 2)
    .sort((a, b) => b.before - b.now - (a.before - a.now) || a.no - b.no);
  return { rows, gone: rows.filter((f) => f.now === 0).length, missing: kilos(rows.reduce((n, f) => n + f.before - f.now, 0)) };
}

/** Kilos per farmer. */
export function kilosByFarmer(rows: readonly { farmerId: string; kg: number }[]): Map<string, number> {
  const grams = new Map<string, number>();
  for (const r of rows) grams.set(r.farmerId, (grams.get(r.farmerId) ?? 0) + Math.round(r.kg * 1000));
  return new Map([...grams].map(([id, g]) => [id, g / 1000]));
}
