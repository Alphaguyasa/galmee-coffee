import { describe, expect, it } from "vitest";
import { byClerk, byKebele, type MoneyRow, type PurchaseRow } from "./period-breakdown";

const purchases: PurchaseRow[] = [
  { farmer_id: "f1", created_by: "a", kg: "10.25", amount: "820.10" },
  { farmer_id: "f2", created_by: "b", kg: 40, amount: 3200 },
  { farmer_id: "f1", created_by: "a", kg: 5.5, amount: 440.2 },
  { farmer_id: "f3", created_by: "gone", kg: 1, amount: 80 },
];
const money: MoneyRow[] = [
  { farmer_id: "f1", created_by: "a", kind: "advance", amount: "500.10" },
  { farmer_id: "g1", created_by: "c", kind: "advance", amount: 1000 },
  { farmer_id: "g1", created_by: "c", kind: "advance", amount: 500 },
  { farmer_id: "g2", created_by: "c", kind: "advance", amount: 250 },
  { farmer_id: "f2", created_by: "c", kind: "payment", amount: 300 },
];
const people = [{ user_id: "a", full_name: "Clerk A" }, { user_id: "b", full_name: "Clerk B" }, { user_id: "c", full_name: "Clerk C" }];

describe("byClerk", () => {
  const lines = byClerk(purchases, money, people, new Set(["g1", "g2"]));

  it("adds up weighings, kilos and money per clerk, most kilos first; a person who left has no name", () => {
    expect(lines.map((l) => [l.userId, l.fullName, l.weighings, l.kg, l.amount])).toEqual([
      ["b", "Clerk B", 1, 40, 3200],
      ["a", "Clerk A", 2, 15.75, 1260.3],
      ["gone", null, 1, 1, 80],
      ["c", "Clerk C", 0, 0, 0],
    ]);
  });

  it("shows who gave advances, and how much went to farmers who never brought coffee", () => {
    const c = lines.find((l) => l.userId === "c");
    expect(c).toMatchObject({ advances: 3, advanced: 1750, paid: 300, advancedNoCoffee: 1750, farmersNoCoffee: 2 });
    expect(lines.find((l) => l.userId === "a")).toMatchObject({ advances: 1, advanced: 500.1, advancedNoCoffee: 0, farmersNoCoffee: 0 });
  });

  it("is empty without purchases or money", () => {
    expect(byClerk([], [], [], new Set())).toEqual([]);
  });
});

describe("byKebele", () => {
  it("puts coffee, average price and advances of each kebele side by side", () => {
    const kebeleOf = new Map([["f1", "Gera 01"], ["f3", "Gera 01"], ["f2", "Gera 02"], ["g1", "Gera 03"], ["g2", "Gera 03"]]);
    expect(byKebele(purchases, money, kebeleOf)).toEqual([
      { kebele: "Gera 02", farmers: 1, weighings: 1, kg: 40, amount: 3200, avgPrice: 80, advanced: 0 },
      { kebele: "Gera 01", farmers: 2, weighings: 3, kg: 16.75, amount: 1340.3, avgPrice: 80.02, advanced: 500.1 },
      { kebele: "Gera 03", farmers: 0, weighings: 0, kg: 0, amount: 0, avgPrice: 0, advanced: 1750 },
    ]);
  });
});
