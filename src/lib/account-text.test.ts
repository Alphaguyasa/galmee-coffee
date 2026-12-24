import { describe, expect, it } from "vitest";
import { accountSince, type AccountLine } from "./account-text";

const line = (day: string, entry: AccountLine["entry"], kg: number | null, credit: number, debit: number, voided = false): AccountLine => ({ day, entry, kg, credit, debit, voided });

describe("a farmer's account as a text", () => {
  it("adds up one season, without cancelled lines and older ones", () => {
    const lines = [line("2026-06-01", "advance", null, 0, 900), line("2026-10-02", "purchase", 10.1, 959.5, 0), line("2026-10-03", "purchase", 20.2, 1919, 0), line("2026-10-03", "purchase", 99, 9000, 0, true), line("2026-10-04", "payment", null, 0, 500.25), line("2026-10-05", "advance", null, 0, 100), line("2026-10-06", "bonus", 40, 80.4, 0)];
    expect(accountSince(lines, "2026-10-01")).toEqual({ weighings: 2, kg: 30.3, bought: 2878.5, advanced: 100, paid: 500.25, bonus: 80.4 });
    expect(accountSince(lines, "2027-01-01")).toEqual({ weighings: 0, kg: 0, bought: 0, advanced: 0, paid: 0, bonus: 0 });
  });
});
