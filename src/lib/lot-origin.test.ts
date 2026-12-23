import { describe, expect, it } from "vitest";
import { lotOrigin, originSheets, type OriginWeighing } from "./lot-origin";

const w = (id: string, kebele: string, kg: number, day = "2026-12-01"): OriginWeighing => ({ farmerId: id, farmerNo: Number(id), farmer: `Farmer ${id}`, kebele, kg, day });
const rows = [w("1", "Goro", 10.1, "2026-12-03"), w("2", "goro ", 20.2), w("1", "Goro", 0.2), w("3", "Dalle", 30.5, "2026-12-09")];

describe("lotOrigin", () => {
  it("adds up farmers and kebeles without losing a gram", () => {
    const o = lotOrigin(rows);
    expect(o.kg).toBe(61);
    expect(o.farmers.map((f) => [f.no, f.weighings, f.kg])).toEqual([[3, 1, 30.5], [2, 1, 20.2], [1, 2, 10.3]]);
    expect(o.kebeles).toEqual([{ kebele: "Dalle", farmers: 1, kg: 30.5, share: 50 }, { kebele: "Goro", farmers: 2, kg: 30.5, share: 50 }]);
    expect([o.firstDay, o.lastDay]).toEqual(["2026-12-01", "2026-12-09"]);
  });

  it("an empty lot has no origin", () => expect(lotOrigin([])).toEqual({ kg: 0, farmers: [], kebeles: [], firstDay: null, lastDay: null }));

  it("the buyer's file has no money in it", () => {
    const l = { lot: "Lot", grade: "Grade", kebele: "Kebele", farmers: "Farmers", share: "%", number: "No.", name: "Name", weighings: "Weighings", kg: "kg", byKebele: "Kebeles", byFarmer: "Farmers" };
    const [k, f] = originSheets({ code: "RED-1", grade: "Red" }, lotOrigin(rows), l);
    expect(k.rows.slice(4)).toEqual([["Kebele", "Farmers", "kg", "%"], ["Dalle", 1, 30.5, 50], ["Goro", 2, 30.5, 50]]);
    expect(f.rows[5]).toEqual([3, "Farmer 3", "Dalle", 1, 30.5]);
  });
});
