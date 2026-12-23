import { describe, expect, it } from "vitest";
import { netKg, sackProblem, weightOf } from "./sacks";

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
