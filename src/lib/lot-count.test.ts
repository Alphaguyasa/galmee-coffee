import { describe, expect, it } from "vitest";
import { countResult } from "./lot-count";

describe("a lot weighed again", () => {
  it("says how much is gone and when that is more than drying", () => {
    expect(countResult({ kg: 98.25, bookKg: 100.5 })).toEqual({ missing: 2.25, percent: 2.2, tooMuch: false });
    expect(countResult({ kg: 90, bookKg: 100 })).toEqual({ missing: 10, percent: 10, tooMuch: true });
    expect(countResult({ kg: 97, bookKg: 100 }).tooMuch).toBe(false);
  });

  it("copes with more than the book, and an empty book", () => {
    expect(countResult({ kg: 101, bookKg: 100 })).toEqual({ missing: -1, percent: 1, tooMuch: false });
    expect(countResult({ kg: 5, bookKg: 0 })).toEqual({ missing: -5, percent: 0, tooMuch: false });
  });
});
