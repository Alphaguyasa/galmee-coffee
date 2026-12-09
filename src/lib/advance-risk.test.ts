import { describe, expect, it } from "vitest";
import { advanceRisk, farmerRisk, seasonWindow, type RiskFarmer, type RiskPurchase } from "./advance-risk";
import { addDays } from "./day";

const TODAY = "2026-12-09"; // Hidar 30, 2019 — in season
const WINDOW = seasonWindow(TODAY);
const farmer = (over: Partial<RiskFarmer> = {}): RiskFarmer => ({ id: "f1", no: 1, name: "Chaltu", kebele: "Gara", due: -2000, ...over });
const buy = (day: string, kg: number, price = 100, farmerId = "f1"): RiskPurchase => ({ farmerId, day, kg, amount: kg * price });

describe("seasonWindow", () => {
  it("runs from Meskerem 1 to today in season", () => {
    expect(WINDOW).toEqual({ from: "2026-09-11", to: TODAY, inSeason: true });
  });

  it("after Yekatit shows the season just closed", () => {
    expect(seasonWindow("2027-04-20")).toEqual({ from: "2026-09-11", to: "2027-03-09", inSeason: false });
  });

  it("uses the day buying opened when the owner recorded one this year", () => {
    expect(seasonWindow(TODAY, "2026-10-01").from).toBe("2026-10-01");
    expect(seasonWindow(TODAY, "2025-10-01").from).toBe("2026-09-11"); // last year's
    expect(seasonWindow(TODAY, "2026-12-20").from).toBe("2026-09-11"); // not yet
  });
});

describe("advanceRisk", () => {
  it("takes the outstanding amount from the balance, to the santim (5,000 advance − 3,000 coffee = 2,000)", () => {
    const board = advanceRisk({
      farmers: [farmer({ due: 3000 - 5000 })],
      purchases: [buy(addDays(TODAY, -3), 30)],
      advances: [{ farmerId: "f1", day: "2026-09-15" }],
      today: TODAY,
      window: WINDOW,
    });
    expect(board.rows[0].outstanding).toBe(2000);
    expect(board.outstanding).toBe(2000);
  });

  it("leaves out farmers who owe nothing", () => {
    const board = advanceRisk({ farmers: [farmer({ due: 0 }), farmer({ id: "f2", due: 150.5 })], purchases: [], advances: [], today: TODAY, window: WINDOW });
    expect(board.rows).toEqual([]);
  });

  it("is underwater after more than 14 silent days: 15 yes, 14 and 13 no", () => {
    const run = (days: number) =>
      advanceRisk({ farmers: [farmer()], purchases: [buy(addDays(TODAY, -days), 10)], advances: [], today: TODAY, window: WINDOW }).rows[0];
    expect(run(15)).toMatchObject({ daysStale: 15, underwater: true });
    expect(run(14).underwater).toBe(false);
    expect(run(13).underwater).toBe(false);
  });

  it("does not flag a fresh advance with no coffee yet", () => {
    const row = advanceRisk({
      farmers: [farmer()],
      purchases: [],
      advances: [{ farmerId: "f1", day: TODAY }],
      today: TODAY,
      window: WINDOW,
    }).rows[0];
    expect(row).toMatchObject({ daysStale: 0, underwater: false, weeklyKg: null, weeksToRecover: null, lastDelivery: null });
  });

  it("ignores last season's deliveries and counts silence from the season start", () => {
    const row = advanceRisk({
      farmers: [farmer()],
      purchases: [buy("2026-02-01", 500)],
      advances: [{ farmerId: "f1", day: "2026-01-10" }],
      today: TODAY,
      window: WINDOW,
    }).rows[0];
    expect(row.kgSeason).toBe(0);
    expect(row.daysStale).toBe(89); // since 2026-09-11
    expect(row.underwater).toBe(true);
  });

  it("works out recovery pace from the median weekly kg and this season's price", () => {
    const row = advanceRisk({
      farmers: [farmer({ due: -3000 })],
      purchases: [
        buy("2026-09-12", 10), // week 0
        buy("2026-09-20", 30), // week 1
        buy("2026-09-21", 10), // week 1 → 40
        buy("2026-12-05", 20), // week 12
      ],
      advances: [],
      today: TODAY,
      window: WINDOW,
    }).rows[0];
    expect(row.kgSeason).toBe(70);
    expect(row.weeklyKg).toBe(20); // median of 10, 40, 20
    expect(row.weeksToRecover).toBe(1.5); // 3000 / (20 kg × 100 birr)
    expect(row.lastDelivery).toBe("2026-12-05");
  });

  it("sorts underwater first, then by amount, and totals both", () => {
    const board = advanceRisk({
      farmers: [
        farmer({ id: "a", no: 1, due: -9000 }),
        farmer({ id: "b", no: 2, due: -1000 }),
        farmer({ id: "c", no: 3, due: -4000 }),
      ],
      purchases: [buy(addDays(TODAY, -2), 5, 100, "a"), buy(addDays(TODAY, -30), 5, 100, "b"), buy(addDays(TODAY, -20), 5, 100, "c")],
      advances: [],
      today: TODAY,
      window: WINDOW,
    });
    expect(board.rows.map((r) => r.farmerId)).toEqual(["c", "b", "a"]);
    expect(board).toMatchObject({ outstanding: 14000, underwaterAmount: 5000, underwaterFarmers: 2 });
  });
});

describe("farmerRisk", () => {
  const f = farmer({ due: -2500 });
  it("reads the farmer's own statement lines, voided ones left out", () => {
    const row = farmerRisk({
      farmer: f,
      lines: [
        { day: "2026-10-01", entry: "advance", kg: null, credit: 0, voided: false },
        { day: addDays(TODAY, -20), entry: "purchase", kg: 25, credit: 2500, voided: false },
        { day: addDays(TODAY, -2), entry: "purchase", kg: 99, credit: 9900, voided: true },
      ],
      today: TODAY,
      window: WINDOW,
    })!;
    expect(row).toMatchObject({ outstanding: 2500, kgSeason: 25, daysStale: 20, underwater: true, weeksToRecover: 1 });
  });

  it("is null when the farmer owes nothing", () => {
    expect(farmerRisk({ farmer: farmer({ due: 300 }), lines: [], today: TODAY, window: WINDOW })).toBeNull();
  });
});
