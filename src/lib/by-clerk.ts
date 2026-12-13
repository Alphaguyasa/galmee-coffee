/** Coffee bought per clerk in a period: who weighed how much, for the owner's check on each collection point. */

export type ClerkPurchaseRow = { created_by: string; kg: number | string; amount: number | string };
export type ClerkPerson = { user_id: string; full_name: string };
export type ClerkLine = { userId: string; fullName: string | null; weighings: number; kg: number; amount: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** One line per clerk, most kilos first; names come from the staff list (null when the person has left). */
export function byClerk(rows: readonly ClerkPurchaseRow[], people: readonly ClerkPerson[]): ClerkLine[] {
  const names = new Map(people.map((p) => [p.user_id, p.full_name]));
  const lines = new Map<string, ClerkLine>();
  for (const r of rows) {
    let l = lines.get(r.created_by);
    if (!l) {
      l = { userId: r.created_by, fullName: names.get(r.created_by) ?? null, weighings: 0, kg: 0, amount: 0 };
      lines.set(r.created_by, l);
    }
    l.weighings += 1;
    l.kg += Number(r.kg);
    l.amount += Number(r.amount);
  }
  return [...lines.values()]
    .map((l) => ({ ...l, kg: round2(l.kg), amount: round2(l.amount) }))
    .sort((a, b) => b.kg - a.kg || b.weighings - a.weighings);
}
