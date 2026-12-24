/** One farmer's account in a few short lines for a phone: what came in since a day, what was given, and where it stands. */
export type AccountLine = { day: string; entry: "purchase" | "advance" | "payment" | "bonus"; kg: number | null; credit: number; debit: number; voided: boolean };
export type AccountSums = { weighings: number; kg: number; bought: number; advanced: number; paid: number; bonus: number };

const add = (list: number[]) => list.reduce((n, x) => n + Math.round(x * 100), 0) / 100;

export function accountSince(lines: readonly AccountLine[], from: string): AccountSums {
  const own = lines.filter((l) => !l.voided && l.day >= from);
  const of = (entry: AccountLine["entry"]) => own.filter((l) => l.entry === entry);
  return {
    weighings: of("purchase").length,
    kg: add(of("purchase").map((l) => l.kg ?? 0)),
    bought: add(of("purchase").map((l) => l.credit)),
    advanced: add(of("advance").map((l) => l.debit)),
    bonus: add(of("bonus").map((l) => l.credit)),
    paid: add(of("payment").map((l) => l.debit)),
  };
}
