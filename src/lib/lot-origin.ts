/** Where the coffee of a lot comes from: the farmers and kebeles behind it, for a buyer who asks. */
import type { XlsxCell } from "@/lib/xlsx";

export type OriginWeighing = { farmerId: string; farmerNo: number; farmer: string; kebele: string; kg: number; day: string };
export type OriginFarmer = { farmerId: string; no: number; name: string; kebele: string; weighings: number; kg: number };
export type OriginKebele = { kebele: string; farmers: number; kg: number; /** Of the whole lot, one decimal. */ share: number };
export type LotOrigin = { kg: number; farmers: OriginFarmer[]; kebeles: OriginKebele[]; firstDay: string | null; lastDay: string | null };

const grams = (kg: number) => Math.round(kg * 1000);

/** Most coffee first in both lists. A kebele counts under one name whatever the capitals. */
export function lotOrigin(rows: readonly OriginWeighing[]): LotOrigin {
  const farmers = new Map<string, OriginFarmer>();
  const kebeles = new Map<string, { kebele: string; people: Set<string>; g: number }>();
  let all = 0;
  for (const r of rows) {
    const g = grams(r.kg);
    all += g;
    const f = farmers.get(r.farmerId) ?? { farmerId: r.farmerId, no: r.farmerNo, name: r.farmer, kebele: r.kebele.trim(), weighings: 0, kg: 0 };
    f.weighings++;
    f.kg += g;
    farmers.set(r.farmerId, f);
    const key = r.kebele.trim().toLocaleLowerCase();
    const k = kebeles.get(key) ?? { kebele: r.kebele.trim(), people: new Set<string>(), g: 0 };
    k.people.add(r.farmerId);
    k.g += g;
    kebeles.set(key, k);
  }
  const days = rows.map((r) => r.day).sort();
  return {
    kg: all / 1000,
    farmers: [...farmers.values()].map((f) => ({ ...f, kg: f.kg / 1000 })).sort((a, b) => b.kg - a.kg || a.no - b.no),
    kebeles: [...kebeles.values()].map((k) => ({ kebele: k.kebele, farmers: k.people.size, kg: k.g / 1000, share: all > 0 ? Math.round((k.g / all) * 1000) / 10 : 0 })).sort((a, b) => b.kg - a.kg || a.kebele.localeCompare(b.kebele)),
    firstDay: days[0] ?? null,
    lastDay: days.at(-1) ?? null,
  };
}

export type OriginLabels = { lot: string; grade: string; kebele: string; farmers: string; share: string; number: string; name: string; weighings: string; kg: string; byKebele: string; byFarmer: string };

/** Two sheets for the buyer: kebeles and farmers. No prices and no phones. */
export function originSheets(lot: { code: string; grade: string }, origin: LotOrigin, l: OriginLabels): { name: string; rows: XlsxCell[][] }[] {
  const head: XlsxCell[][] = [[l.lot, lot.code], [l.grade, lot.grade], [l.kg, origin.kg], []];
  return [
    { name: l.byKebele, rows: [...head, [l.kebele, l.farmers, l.kg, l.share], ...origin.kebeles.map((k): XlsxCell[] => [k.kebele, k.farmers, k.kg, k.share])] },
    { name: l.byFarmer, rows: [...head, [l.number, l.name, l.kebele, l.weighings, l.kg], ...origin.farmers.map((f): XlsxCell[] => [f.no, f.name, f.kebele, f.weighings, f.kg])] },
  ];
}
