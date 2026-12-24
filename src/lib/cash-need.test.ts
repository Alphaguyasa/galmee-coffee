import { describe, expect, it } from "vitest";
import { cashNeed } from "./cash-need";

const row = (day: string, amount: number, method = "cash") => ({ day, amount, method });

describe("cash for the next buying day", () => {
  it("takes the middle of the last five days with cash, and the most", () => {
    const rows = [row("2026-12-10", 999_999), row("2026-12-18", 1000), row("2026-12-18", 500.5), row("2026-12-19", 4000), row("2026-12-20", 2000), row("2026-12-22", 90_000), row("2026-12-23", 3000), row("2026-12-24", 50_000)];
    expect(cashNeed(rows, "2026-12-24")).toEqual({ days: 5, usual: 3000, most: 90_000 });
  });

  it("does not count Telebirr, and says nothing with too few days", () => {
    expect(cashNeed([row("2026-12-20", 10), row("2026-12-21", 10), row("2026-12-22", 10, "telebirr")], "2026-12-24")).toBeNull();
    expect(cashNeed([row("2026-12-20", 10), row("2026-12-21", 20), row("2026-12-22", 30), row("2026-12-23", 40)], "2026-12-24")).toEqual({ days: 4, usual: 25, most: 40 });
  });
});
