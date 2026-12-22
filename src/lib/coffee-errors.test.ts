import { describe, expect, it } from "vitest";
import { coffeeErrorKey } from "./coffee-errors";

describe("coffeeErrorKey", () => {
  it("says read-only when the business may not record right now", () => {
    expect(coffeeErrorKey("locked")).toBe("locked");
    expect(coffeeErrorKey("paused")).toBe("locked");
  });
  it("keeps known refusals and hides anything else", () => {
    expect(coffeeErrorKey("overpayment")).toBe("overpayment");
    expect(coffeeErrorKey("the table is locked by another process")).toBe("generic");
    expect(coffeeErrorKey(undefined)).toBe("generic");
  });
});
