import { describe, expect, it } from "vitest";
import { kilosByFarmer, quietFarmers } from "./quiet-farmers";

const farmer = (no: number, active = true) => ({ id: `f${no}`, no, name: `Farmer ${no}`, kebele: "Goro", phone: null, due: 0, active });

describe("farmers who stayed away", () => {
  it("lists who brings nothing or less than half of last season, the biggest gap first", () => {
    const before = kilosByFarmer([{ farmerId: "f1", kg: 40 }, { farmerId: "f1", kg: 60.5 }, { farmerId: "f2", kg: 500 }, { farmerId: "f3", kg: 100 }, { farmerId: "f4", kg: 900 }]);
    const now = kilosByFarmer([{ farmerId: "f2", kg: 200 }, { farmerId: "f3", kg: 50 }, { farmerId: "f5", kg: 10 }]);
    const { rows, gone, missing } = quietFarmers([farmer(1), farmer(2), farmer(3), farmer(4, false), farmer(5)], before, now);
    expect(rows.map((r) => [r.id, r.before, r.now])).toEqual([["f2", 500, 200], ["f1", 100.5, 0]]);
    expect([gone, missing]).toEqual([1, 400.5]);
  });

  it("is empty in a first season", () => expect(quietFarmers([farmer(1)], new Map(), new Map([["f1", 5]]))).toEqual({ rows: [], gone: 0, missing: 0 }));
});
