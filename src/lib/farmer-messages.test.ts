import { describe, expect, it } from "vitest";
import { ABOUT, farmerGroups, farmerMessage, MESSAGE_LANGS } from "./farmer-messages";

const f = (no: number, kebele: string, due: number) => ({ id: `f${no}`, no, name: `Farmer ${no}`, kebele, phone: "0911700001", due });
const prices = [{ name: "Red cherry", price: 95 }, { name: "Dry", price: 210.5 }];
const day = "2026-12-23";

describe("messages to farmers", () => {
  it("says the prices, the money that waits and the loan that is open", () => {
    expect(farmerMessage("prices", "Bonga Coffee", "en", day, f(7, "Goro", 0), prices)?.text).toBe("Bonga Coffee: today's coffee prices, Tahsas 14, 2019. Red cherry 95.00 birr a kilo, Dry 210.50 birr a kilo. Bring your coffee. Thank you.");
    expect(farmerMessage("money", "Bonga Coffee", "en", day, f(7, "Goro", 1250), prices)?.text).toBe("Bonga Coffee: 1,250.00 birr for your coffee is waiting for you. Come and take it when it suits you. Card no. 7.");
    expect(farmerMessage("loan", "Bonga Coffee", "en", day, f(7, "Goro", -300), prices)?.text).toBe("Bonga Coffee: 300.00 birr of your advance is still open. Card no. 7. It is taken off when you bring coffee. Thank you.");
  });

  it("groups by kebele and leaves out who it is not about", () => {
    const list = [f(1, "Goro", 10), f(2, "Dalle", -5), f(3, "Goro", 900), f(4, "Goro", 0)];
    expect(farmerGroups("money", "B", "am", day, list, prices).map((g) => [g.title, g.rows.map((r) => r.name)])).toEqual([["Goro", ["Farmer 3", "Farmer 1"]]]);
    expect(farmerGroups("loan", "B", "om", day, list, prices).map((g) => g.title)).toEqual(["Dalle"]);
    expect(farmerGroups("prices", "B", "en", day, list, prices).map((g) => g.rows.length)).toEqual([1, 3]);
    expect(farmerGroups("prices", "B", "en", day, list, [])).toEqual([]);
  });

  it("a new price is a new message, and every language has its words", () => {
    const key = (price: number) => farmerMessage("prices", "B", "am", day, f(1, "G", 0), [{ name: "Red", price }])?.key;
    expect(key(95)).not.toBe(key(96));
    for (const about of ABOUT) expect(new Set(MESSAGE_LANGS.map((l) => farmerMessage(about, "B", l, day, f(1, "G", about === "loan" ? -1 : 1), prices)?.text)).size).toBe(3);
  });
});
