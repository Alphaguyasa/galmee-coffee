import { describe, expect, it } from "vitest";
import { lastSoldPrices } from "./lot-offer";

const lot = (grade: string, openedOn: string, pricePerKg: number | null) => ({ grade, openedOn, sale: pricePerKg === null ? null : { kg: 1, amount: pricePerKg, pricePerKg, margin: 0 } });

describe("price an offer starts from", () => {
  it("is what the newest sold lot of that grade brought", () => {
    expect(lastSoldPrices([lot("Red", "2026-12-01", 130), lot("Red", "2026-12-10", 141.5), lot("Red", "2026-12-20", null), lot("Dry", "2026-11-01", 90)])).toEqual([{ grade: "Dry", price: 90 }, { grade: "Red", price: 141.5 }]);
  });
  it("has none for a grade never sold", () => expect(lastSoldPrices([lot("Red", "2026-12-01", null)])).toEqual([]));
});
