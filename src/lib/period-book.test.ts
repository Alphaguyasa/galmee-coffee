import { describe, expect, it } from "vitest";
import { periodBook, type BookLabels, type BookMoney, type BookWeighing } from "./period-book";

const words = "days weighings money date ethDate count kg bought loans payments given total number farmer kebele grade lot price amount moisture kind method note by".split(" ");
const l = { ...Object.fromEntries(words.map((w) => [w, w])), ethDay: (d: string) => `E${d}`, kindName: (k: string) => k, methodName: (m: string) => m } as BookLabels;
const w = (day: string, kg: number, amount: number): BookWeighing => ({ day, farmerNo: 1, farmer: "Aster", kebele: "Goro", grade: "Red", lot: "L-1", kg, price: 95, amount, moisture: "" });
const m = (day: string, kind: BookMoney["kind"], amount: number): BookMoney => ({ day, farmerNo: 1, farmer: "Aster", kind, amount, method: "cash", note: "", by: "Hana" });

describe("periodBook", () => {
  const [days, weighings, money] = periodBook([w("2026-12-02", 10.1, 959.5), w("2026-12-02", 20.2, 1919)], [m("2026-12-01", "advance", 500), m("2026-12-02", "payment", 0.1), m("2026-12-02", "payment", 0.2)], l);

  it("sets coffee and money side by side per day, with the sums", () => {
    expect(days.rows.slice(1)).toEqual([
      ["2026-12-01", "E2026-12-01", 0, 0, 0, 500, 0, 500],
      ["2026-12-02", "E2026-12-02", 2, 30.3, 2878.5, 0, 0.3, 0.3],
      ["total", null, 2, 30.3, 2878.5, 500, 0.3, 500.3],
    ]);
  });

  it("keeps every line, empty notes as empty cells", () => {
    expect(weighings.rows[1]).toEqual(["2026-12-02", "E2026-12-02", 1, "Aster", "Goro", "Red", "L-1", 10.1, 95, 959.5, null]);
    expect(money.rows[1]).toEqual(["2026-12-01", "E2026-12-01", 1, "Aster", "advance", 500, "cash", null, "Hana"]);
  });
});
