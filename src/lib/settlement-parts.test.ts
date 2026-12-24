import { describe, expect, it } from "vitest";
import { needsSheet, part, SHEETS_PER_PART } from "./settlement-parts";

const row = (kebele: string, kg: number, owes = 0) => ({ kebele, kg, owes });

describe("settlement sheets for a whole kebele", () => {
  it("leaves out who brought nothing and owes nothing", () => {
    expect(needsSheet([row("Edo", 10), row("Edo", 0), row("Edo", 0, 500), row("Bura", 5)], "Edo")).toHaveLength(2);
    expect(needsSheet([row("Edo", 10), row("Bura", 5)], "")).toHaveLength(2);
  });

  it("splits into parts and keeps to those there are", () => {
    const rows = Array.from({ length: SHEETS_PER_PART + 3 }, (_, i) => i);
    expect(part(rows, "2")).toEqual({ rows: rows.slice(SHEETS_PER_PART), part: 2, parts: 2 });
    expect(part(rows, "9").part).toBe(2);
    expect(part(rows, "x").part).toBe(1);
    expect(part([], undefined)).toEqual({ rows: [], part: 1, parts: 1 });
  });
});
