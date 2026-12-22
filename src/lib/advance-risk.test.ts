import { describe, expect, it } from "vitest";
import { advanceRisk, farmerRisk, lastSeasonWindow, seasonWindow, shareOfSeasonRemaining, type RiskFarmer, type RiskPurchase } from "./advance-risk";
import { addDays } from "./day";

const TODAY = "2026-12-09"; // Hidar 30, 2019 — in season
const WINDOW = seasonWindow(TODAY);
const farmer = (over: Partial<RiskFarmer> = {}): RiskFarmer => ({ id: "f1", no: 1, name: "Chaltu", kebele: "Gara", due: -2000, ...over });
const buy = (day: string, kg: number, price = 100, farmerId = "f1"): RiskPurchase => ({ farmerId, day, kg, amount: kg * price });

describe("seasonWindow with a business's own season", () => {
  // Tikimt 15 to Tir 30.
  const rules = { fromMonth: 2, fromDay: 15, toMonth: 5, toDay: 30, quietDays: 10 };
  it("runs from its own first day", () => {
    expect(seasonWindow("2026-12-22", null, rules)).toEqual({ from: "2026-10-25", to: "2026-12-22", inSeason: true });
  });
  it("is last year's closed season until buying begins, unless buying opened early", () => {
    expect(seasonWindow("2026-10-01", null, rules)).toEqual({ from: "2025-10-25", to: "2026-02-07", inSeason: false });
    expect(seasonWindow("2026-10-01", "2026-09-25", rules)).toEqual({ from: "2026-09-25", to: "2026-10-01", inSeason: true });
  });
  it("closes on its own last day and compares with the same days a year earlier", () => {
    const closed = seasonWindow("2027-02-20", null, rules);
    expect(closed).toEqual({ from: "2026-10-25", to: "2027-02-07", inSeason: false });
    expect(lastSeasonWindow(closed, rules)).toEqual({ from: "2025-10-25", to: "2026-02-07", inSeason: false });
  });
});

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

describe("season-end forecast", () => {
  // Last season (2018): Meskerem 1 = 2025-09-11. Today (Hidar 30, 2019) matches 2025-12-09 last year.
  const lastSeason: RiskPurchase[] = [
    buy("2025-10-01", 400, 100, "other"), // before the same day last year
    buy("2025-12-20", 600, 100, "other"), // after it → 60% of last season still to come
    buy("2025-10-05", 120, 100, "bonsa"),
    buy("2026-01-10", 180, 100, "bonsa"), // Bonsa brought 300 kg last season
  ];

  it("reads today's place on last season's curve", () => {
    // all kilos: 1300; after 2025-12-09: 780 → 0.6
    expect(shareOfSeasonRemaining(lastSeason, TODAY)).toBeCloseTo(0.6);
    expect(shareOfSeasonRemaining([], TODAY)).toBeNull();
    expect(lastSeasonWindow(WINDOW)).toEqual({ from: "2025-09-11", to: "2026-03-09", inSeason: false });
  });

  it("projects what a farmer will still owe at season end and puts them first", () => {
    const board = advanceRisk({
      farmers: [
        farmer({ id: "quiet", no: 1, due: -1000 }),
        farmer({ id: "bonsa", no: 2, name: "Bonsa Gemeda", due: -20100 }),
      ],
      purchases: [buy(addDays(TODAY, -2), 10, 100, "bonsa"), buy(addDays(TODAY, -30), 5, 100, "quiet")],
      advances: [],
      today: TODAY,
      window: WINDOW,
      lastSeason,
    });
    expect(board.shareRemaining).toBeCloseTo(0.6);
    const bonsa = board.rows[0];
    expect(bonsa.farmerId).toBe("bonsa"); // not quiet, but short at season end
    expect(bonsa.lastSeasonKg).toBe(300);
    expect(bonsa.expectedKg).toBe(180);
    expect(bonsa.projected).toBe(2100); // 20,100 − 180 kg × 100 birr
    expect(board.rows[1]).toMatchObject({ farmerId: "quiet", underwater: true, expectedKg: null, projected: null });
  });

  it("does not forecast off-season", () => {
    const board = advanceRisk({
      farmers: [farmer({ id: "bonsa", due: -500 })],
      purchases: [],
      advances: [],
      today: "2027-04-20",
      window: seasonWindow("2027-04-20"),
      lastSeason,
    });
    expect(board.shareRemaining).toBeNull();
    expect(board.rows[0].projected).toBeNull();
  });
});
