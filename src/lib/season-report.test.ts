import { describe, expect, it } from "vitest";
import { changePercent, dayLastYear, seasonLots, seasonWeeks, sumGrades, weekLines } from "./season-report";

const line = (gradeId: string, kg: number, amount: number) => ({ gradeId, name: gradeId, purchases: 1, kg, amount });

describe("seasonWeeks", () => {
  it("covers every day once and ends with the window", () => {
    expect(seasonWeeks({ from: "2026-09-11", to: "2026-09-25" })).toEqual([
      { from: "2026-09-11", to: "2026-09-17" }, { from: "2026-09-18", to: "2026-09-24" }, { from: "2026-09-25", to: "2026-09-25" },
    ]);
    expect(seasonWeeks({ from: "2026-09-11", to: "2026-09-11" })).toHaveLength(1);
  });
});

describe("prices", () => {
  it("weighs the average price by kilos", () => {
    expect(sumGrades([line("a", 100, 6000), line("b", 300, 24000)])).toEqual({ purchases: 2, kg: 400, amount: 30000, price: 75 });
    expect(sumGrades([line("a", 100, 6000), line("b", 300, 24000)], "a").price).toBe(60);
  });
  it("has no price in a week without coffee", () => {
    expect(weekLines([{ from: "x", to: "y", grades: [line("a", 1, 50)] }], "b")).toEqual([{ from: "x", to: "y", purchases: 0, kg: 0, amount: 0, price: null }]);
  });
});

describe("against last season", () => {
  it("takes the same Ethiopian day, across a leap year too", () => {
    expect(dayLastYear("2026-12-23")).toBe("2025-12-23"); // Tahsas 14
    expect(dayLastYear("2027-09-12")).toBe("2026-09-11"); // Meskerem 1, a day later after a leap year
    expect(dayLastYear("2027-09-11")).toBe("2026-09-10"); // Pagume 6 has no day the year before
  });
  it("gives whole percent, or nothing without a last season", () => {
    expect(changePercent(150, 100)).toBe(50);
    expect(changePercent(80, 100)).toBe(-20);
    expect(changePercent(80, 0)).toBeNull();
  });
});

describe("seasonLots", () => {
  const lot = (openedOn: string, kg: number, sale: { kg: number; amount: number; margin: number } | null = null) => ({ openedOn, status: "open", kg, amount: kg * 50, sale });
  it("splits this season's lots into sold and not sold, without empty ones", () => {
    const lots = [lot("2026-10-01", 100, { kg: 98, amount: 6000, margin: 1000 }), lot("2026-11-01", 40), lot("2026-11-02", 0), lot("2025-11-01", 500)];
    expect(seasonLots(lots, { from: "2026-09-11", to: "2026-12-23" })).toEqual({ sold: 1, soldKg: 98, soldAmount: 6000, margin: 1000, unsold: 1, unsoldKg: 40, unsoldCost: 2000 });
  });
});
