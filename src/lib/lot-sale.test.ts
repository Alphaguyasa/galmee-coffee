import { describe, expect, it } from "vitest";
import { lotSaleSchema } from "@/server/validation";
import { saleSummary, weightDifference } from "./lot-sale";

const lot = (status: "open" | "closed" | "dispatched", sale: { kg: number; amount: number; pricePerKg: number; margin: number } | null) => ({
  status, kg: 100, amount: 9000, purchases: 4, sale,
});

describe("lot sales", () => {
  it("adds up sold lots and counts dispatched lots with no sale yet", () => {
    const summary = saleSummary([
      lot("open", null),
      lot("dispatched", null),
      lot("dispatched", { kg: 98, amount: 11000.1, pricePerKg: 112.25, margin: 2000.1 }),
      lot("dispatched", { kg: 99, amount: 8000.2, pricePerKg: 80.81, margin: -999.8 }),
    ]);
    expect(summary).toEqual({ soldLots: 2, soldAmount: 19000.3, margin: 1000.3, waiting: 1 });
  });

  it("shows weight lost and weight gained at the buyer's scale", () => {
    expect(weightDifference(820, 812.4)).toBe(7.6);
    expect(weightDifference(100, 101)).toBe(-1);
  });

  it("accepts thousands separators and refuses empty, zero or negative figures", () => {
    const id = "00000000-0000-4000-8000-000000000401";
    expect(lotSaleSchema.parse({ lot: id, kg: "1,200.5", amount: "150,000" })).toEqual({ lot: id, kg: 1200.5, amount: 150000 });
    for (const bad of ["", "0", "-5", "abc"]) {
      expect(lotSaleSchema.safeParse({ lot: id, kg: bad, amount: "10" }).success).toBe(false);
      expect(lotSaleSchema.safeParse({ lot: id, kg: "10", amount: bad }).success).toBe(false);
    }
  });
});
