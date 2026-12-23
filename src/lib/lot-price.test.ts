import { describe, expect, it } from "vitest";
import { reckonPrice, usualLoss } from "./lot-price";

describe("what a lot must bring", () => {
  it("finds the price that loses nothing, rounded up", () => {
    expect(reckonPrice({ kg: 300, paid: 28_500, costs: 0, lossPercent: 0, offer: null })).toEqual({ sellKg: 300, breakEven: 95, margin: null });
    expect(reckonPrice({ kg: 300, paid: 10_000, costs: 0, lossPercent: 0, offer: null })?.breakEven).toBe(33.34);
  });
  it("counts transport and lost weight", () => {
    const r = reckonPrice({ kg: 1000, paid: 95_000, costs: 3000, lossPercent: 2, offer: 110 })!;
    expect(r).toEqual({ sellKg: 980, breakEven: 100, margin: 9800 });
    expect(reckonPrice({ kg: 1000, paid: 95_000, costs: 3000, lossPercent: 2, offer: 99.5 })?.margin).toBe(-490);
  });
  it("has no answer without weight", () => {
    expect(reckonPrice({ kg: 0, paid: 0, costs: 0, lossPercent: 0, offer: 1 })).toBeNull();
    expect(reckonPrice({ kg: 10, paid: 5, costs: 0, lossPercent: 100, offer: 1 })).toBeNull();
  });
  it("learns the usual loss from sold lots", () => {
    expect(usualLoss([{ kg: 1000, sale: { kg: 980 } }, { kg: 500, sale: { kg: 495 } }, { kg: 300, sale: null }])).toBe(1.7);
    expect(usualLoss([{ kg: 300, sale: null }])).toBeNull();
    expect(usualLoss([{ kg: 300, sale: { kg: 310 } }])).toBe(0);
  });
});
