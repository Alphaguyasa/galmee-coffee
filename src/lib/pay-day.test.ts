import { describe, expect, it } from "vitest";
import { batches, notesFor, sumBirr } from "./pay-day";

describe("cash for a pay day", () => {
  it("counts the notes farmer by farmer, so nobody needs change", () => {
    // 380 twice is 760 together, which three 200 notes and a 100 would cover, but not into two hands.
    expect(notesFor([380, 380])).toEqual({ notes: [{ note: 200, count: 2 }, { note: 100, count: 2 }, { note: 50, count: 2 }, { note: 10, count: 6 }], santim: 0 });
    expect(notesFor([18.35, 0.7])).toEqual({ notes: [{ note: 10, count: 1 }, { note: 5, count: 1 }, { note: 1, count: 3 }], santim: 105 });
    expect(notesFor([])).toEqual({ notes: [], santim: 0 });
  });
  it("the notes and coins always make the total", () => {
    const amounts = [1234.56, 0.1, 0.2, 99999.99, 5];
    const { notes, santim } = notesFor(amounts);
    expect(Math.round(notes.reduce((n, x) => n + x.note * x.count, 0) * 100) + santim).toBe(Math.round(sumBirr(amounts) * 100));
  });
  it("sends the rows in small groups", () => {
    expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(batches([])).toEqual([]);
  });
});
