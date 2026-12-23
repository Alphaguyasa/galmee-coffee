import { describe, expect, it } from "vitest";
import { netKg, sackProblem, weightOf, noteWithPercent, paidKg, percentOf } from "./sacks";

describe("sacks", () => {
  it("adds the weights and takes the empty sack off each", () => {
    expect(netKg([61.2, 60.1, 58.3], 0.8)).toBe(177.2);
    expect(netKg([0.1, 0.2], 0)).toBe(0.3);
    expect(netKg([], 1)).toBe(0);
    expect(netKg([1], 2)).toBe(0);
  });
  it("reads weights with a point or a comma and nothing else", () => {
    expect(["60", "60.5", "60,5", " 7 "].map(weightOf)).toEqual([60, 60.5, 60.5, 7]);
    expect(["", "-3", "6O", "1.2.3", "1e3", "123456"].map(weightOf)).toEqual([null, null, null, null, null, null]);
  });
  it("refuses a sack that is not heavier than an empty one", () => {
    expect(sackProblem("0", 0)).toBe("weight");
    expect(sackProblem("0.8", 0.8)).toBe("lighter");
    expect(sackProblem("61", 0.8)).toBeNull();
  });
});

describe("taking off for damp or dirty coffee", () => {
  it("reads a percentage as it is typed", () => {
    expect(["", " 2 ", "2.5%", "2,5", "0"].map(percentOf)).toEqual([0, 2, 2.5, 2.5, 0]);
    expect(["51", "-1", "two", "100", "2.555"].map(percentOf)).toEqual([null, null, null, null, null]);
  });
  it("pays for the rest, to the hundredth of a kilo", () => {
    expect(paidKg(102, 2)).toBe(99.96);
    expect(paidKg(33.33, 2.5)).toBe(32.5);
    expect(paidKg(61.5, 0)).toBe(61.5);
  });
  it("writes it into the note, which never gets too long", () => {
    expect(noteWithPercent("", 102, 2)).toBe("102 kg − 2%");
    expect(noteWithPercent(" damp ", 102, 2)).toBe("damp · 102 kg − 2%");
    expect(noteWithPercent("damp", 102, 0)).toBe("damp");
    const long = noteWithPercent("x".repeat(200), 1234.56, 12.25);
    expect(long).toHaveLength(120);
    expect(long.endsWith("1234.56 kg − 12.25%")).toBe(true);
  });
});
