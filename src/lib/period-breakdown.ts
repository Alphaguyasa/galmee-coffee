/** Who bought, who handed out money and where the coffee came from in a period, for the owner's checks. */

export type PurchaseRow = { farmer_id: string; created_by: string; kg: number | string; amount: number | string };
export type MoneyRow = { farmer_id: string; created_by: string; kind: string; amount: number | string };
export type ClerkPerson = { user_id: string; full_name: string };

export type ClerkLine = {
  userId: string;
  /** Null when the person has left. */
  fullName: string | null;
  weighings: number;
  kg: number;
  amount: number;
  advances: number;
  advanced: number;
  paid: number;
  /** Advances to farmers who have never brought any coffee, and how many such farmers. */
  advancedNoCoffee: number;
  farmersNoCoffee: number;
};

export type KebeleLine = { kebele: string; farmers: number; weighings: number; kg: number; amount: number; avgPrice: number; advanced: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

function group<T>(create: (key: string) => T) {
  const lines = new Map<string, T>();
  return {
    line(key: string): T {
      let l = lines.get(key);
      if (!l) lines.set(key, (l = create(key)));
      return l;
    },
    all: () => [...lines.values()],
  };
}

/** One line per clerk who weighed coffee or gave money, most kilos first, then most advances. */
export function byClerk(
  purchases: readonly PurchaseRow[],
  money: readonly MoneyRow[],
  people: readonly ClerkPerson[],
  /** Farmers without a single weighing, ever. */
  neverDelivered: ReadonlySet<string>,
): ClerkLine[] {
  const names = new Map(people.map((p) => [p.user_id, p.full_name]));
  const clerks = group((userId) => ({
    userId, fullName: names.get(userId) ?? null, weighings: 0, kg: 0, amount: 0, advances: 0, advanced: 0, paid: 0, advancedNoCoffee: 0, noCoffee: new Set<string>(),
  }));
  for (const p of purchases) {
    const l = clerks.line(p.created_by);
    l.weighings += 1;
    l.kg += Number(p.kg);
    l.amount += Number(p.amount);
  }
  for (const m of money) {
    const l = clerks.line(m.created_by);
    if (m.kind !== "advance") {
      l.paid += Number(m.amount);
      continue;
    }
    l.advances += 1;
    l.advanced += Number(m.amount);
    if (neverDelivered.has(m.farmer_id)) {
      l.advancedNoCoffee += Number(m.amount);
      l.noCoffee.add(m.farmer_id);
    }
  }
  return clerks
    .all()
    .map(({ noCoffee, ...l }) => ({
      ...l, kg: round2(l.kg), amount: round2(l.amount), advanced: round2(l.advanced), paid: round2(l.paid),
      advancedNoCoffee: round2(l.advancedNoCoffee), farmersNoCoffee: noCoffee.size,
    }))
    .sort((a, b) => b.kg - a.kg || b.advanced - a.advanced || b.weighings - a.weighings);
}

/** One line per kebele the farmers live in, most kilos first: coffee, average price and advances side by side. */
export function byKebele(purchases: readonly PurchaseRow[], money: readonly MoneyRow[], kebeleOf: ReadonlyMap<string, string>): KebeleLine[] {
  const kebeles = group((kebele) => ({ kebele, farmers: new Set<string>(), weighings: 0, kg: 0, amount: 0, advanced: 0 }));
  for (const p of purchases) {
    const kebele = kebeleOf.get(p.farmer_id);
    if (!kebele) continue;
    const l = kebeles.line(kebele);
    l.farmers.add(p.farmer_id);
    l.weighings += 1;
    l.kg += Number(p.kg);
    l.amount += Number(p.amount);
  }
  for (const m of money) {
    const kebele = kebeleOf.get(m.farmer_id);
    if (kebele && m.kind === "advance") kebeles.line(kebele).advanced += Number(m.amount);
  }
  return kebeles
    .all()
    .map((l) => ({
      kebele: l.kebele, farmers: l.farmers.size, weighings: l.weighings, kg: round2(l.kg), amount: round2(l.amount),
      avgPrice: l.kg > 0 ? round2(l.amount / l.kg) : 0, advanced: round2(l.advanced),
    }))
    .sort((a, b) => b.kg - a.kg || b.advanced - a.advanced || a.kebele.localeCompare(b.kebele));
}
