import { describe, expect, it } from "vitest";
import { byClerk } from "./by-clerk";

describe("byClerk", () => {
  it("adds up weighings, kilos and money per clerk, most kilos first", () => {
    const lines = byClerk(
      [
        { created_by: "a", kg: "10.25", amount: "820.10" },
        { created_by: "b", kg: 40, amount: 3200 },
        { created_by: "a", kg: 5.5, amount: 440.2 },
        { created_by: "gone", kg: 1, amount: 80 },
      ],
      [
        { user_id: "a", full_name: "Clerk A" },
        { user_id: "b", full_name: "Clerk B" },
      ],
    );
    expect(lines).toEqual([
      { userId: "b", fullName: "Clerk B", weighings: 1, kg: 40, amount: 3200 },
      { userId: "a", fullName: "Clerk A", weighings: 2, kg: 15.75, amount: 1260.3 },
      { userId: "gone", fullName: null, weighings: 1, kg: 1, amount: 80 },
    ]);
  });
  it("is empty without purchases", () => {
    expect(byClerk([], [])).toEqual([]);
  });
});
