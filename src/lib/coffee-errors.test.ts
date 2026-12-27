import { describe, expect, it } from "vitest";
import { chosenFarmerError, coffeeErrorKey, rpcErrorKey } from "./coffee-errors";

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

describe("rpcErrorKey", () => {
  it("does not blame the entry when nobody answered", () => {
    for (const status of [0, 401, 408, 429, 500, 503]) expect(rpcErrorKey("the database is starting up", status)).toBe("not_reached");
  });
  it("keeps a refusal a refusal", () => {
    expect(rpcErrorKey("overpayment", 400)).toBe("overpayment");
    expect(rpcErrorKey("locked", 400)).toBe("locked");
    expect(rpcErrorKey("duplicate key", 409)).toBe("generic");
  });
});

describe("chosenFarmerError", () => {
  it("never asks to choose a farmer who was chosen", () => {
    expect(chosenFarmerError("farmer_not_found")).toBe("farmer_inactive");
    expect(chosenFarmerError("overpayment")).toBe("overpayment");
  });
});
