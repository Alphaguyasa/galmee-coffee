import { describe, expect, it } from "vitest";
import { settleSeason, type SettlementInput } from "./settlement";

const season = { startsOn: "2025-10-11", endsOn: "2026-02-08", bonus: 2.5 };
let n = 0;
const line = (day: string, entry: SettlementInput["entry"], amount: number, kg: number | null = null, voided = false): SettlementInput => ({
  id: String(++n), day, entry, label: entry === "purchase" ? "G1" : null, kg, price: kg ? amount / kg : null,
  credit: entry === "purchase" || entry === "bonus" ? amount : 0, debit: entry === "purchase" || entry === "bonus" ? 0 : amount, voided,
});

describe("settleSeason", () => {
  it("sums the season and carries the earlier balance in", () => {
    const s = settleSeason(
      [
        line("2025-09-01", "advance", 1000), // before the season: farmer owed 1000
        line("2025-11-02", "purchase", 4250.1, 35.5),
        line("2025-10-20", "purchase", 1200, 10),
        line("2025-11-05", "advance", 500),
        line("2026-01-10", "payment", 2000),
        line("2026-03-01", "purchase", 999, 9), // after the season: ignored
      ],
      season,
    );
    expect(s.opening).toBe(-1000);
    expect(s.kg).toBe(45.5);
    expect(s.bought).toBe(5450.1);
    expect(s.advanced).toBe(500);
    expect(s.paid).toBe(2000);
    expect(s.closing).toBe(1950.1);
    expect(s.bonus).toBe(113.75);
    expect(s.toSettle).toBe(2063.85);
    expect(s.purchases.map((p) => p.day)).toEqual(["2025-10-20", "2025-11-02"]);
  });

  it("ignores voided lines and includes both end days", () => {
    const s = settleSeason(
      [line("2025-10-11", "purchase", 100, 1), line("2026-02-08", "purchase", 100, 1), line("2025-12-01", "purchase", 5000, 50, true)],
      season,
    );
    expect(s.kg).toBe(2);
    expect(s.bought).toBe(200);
    expect(s.purchases).toHaveLength(2);
  });

  it("shows what the farmer still owes as a negative amount", () => {
    const s = settleSeason([line("2025-10-12", "advance", 3000), line("2025-10-13", "purchase", 1000, 10)], { ...season, bonus: 0 });
    expect(s.toSettle).toBe(-2000);
    expect(s.bonus).toBe(0);
  });

  it("takes the bonus as it was put on the account, also after the season, and once", () => {
    const named = { ...season, name: "2018 harvest" };
    const bonus = (day: string, amount: number, label: string, voided = false) => ({ ...line(day, "bonus", amount, 10, voided), label });
    const coffee = line("2025-11-02", "purchase", 1000, 10);
    expect(settleSeason([coffee], named)).toMatchObject({ bonus: 25, toSettle: 1025 });
    // The rate was changed afterwards: what is on the account counts.
    expect(settleSeason([coffee, bonus("2026-03-01", 30, "2018 harvest")], named)).toMatchObject({ bonus: 30, closing: 1000, toSettle: 1030, earlierBonus: 0 });
    expect(settleSeason([coffee, bonus("2026-03-01", 30, "2018 harvest", true)], named).bonus).toBe(25);
    // Last season's bonus came on the account in this one.
    expect(settleSeason([coffee, bonus("2025-10-20", 12.5, "2017 harvest")], named)).toMatchObject({ earlierBonus: 12.5, bonus: 25, toSettle: 1037.5 });
  });

  it("counts what was paid after the season, up to what the season left open", () => {
    const coffee = line("2025-11-02", "purchase", 1000, 10);
    const later = (amount: number, voided = false) => line("2026-02-20", "payment", amount, null, voided);
    expect(settleSeason([coffee, later(1025)], season)).toMatchObject({ paid: 1025, bonus: 25, toSettle: 0 });
    expect(settleSeason([coffee, line("2026-01-10", "payment", 300), later(400)], season)).toMatchObject({ paid: 700, toSettle: 325 });
    // More than that was for coffee of the next season.
    expect(settleSeason([coffee, line("2026-11-01", "purchase", 5000, 40), later(6025)], season)).toMatchObject({ kg: 10, paid: 1025, toSettle: 0 });
    expect(settleSeason([coffee, later(1025, true)], season).toSettle).toBe(1025);
    // Who owed at the end was not paid for this season.
    expect(settleSeason([line("2025-10-12", "advance", 3000), later(500)], season)).toMatchObject({ paid: 0, toSettle: -3000 });
  });
});
