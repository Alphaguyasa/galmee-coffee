import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import { tenantExportSheets, type TenantExportInput } from "./tenant-export";
import { buildXlsx } from "./xlsx";

const t = (key: string, values?: Record<string, string | number>) => {
  const text = key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], en.export);
  if (typeof text !== "string") throw new Error(`missing export.${key}`);
  return text.replace(/\{(\w+)\}/g, (_, k) => String(values?.[k] ?? ""));
};
const table = (rows: Record<string, unknown>[], truncated = false) => ({ rows, truncated });

const data: TenantExportInput = {
  tenantName: "Fixture Coffee",
  staff: table([{ user_id: "u1", full_name: "Clerk One" }]),
  grades: table([{ id: "g1", code: "G1", name: "Red cherry", default_price: "120.00", active: true, created_at: "2026-10-01" }]),
  farmers: table([{ id: "f1", farmer_no: 17, name: "=HYPERLINK(1)", kebele: "Aleta", phone: null, active: false, created_at: "2026-10-01" }]),
  lots: table([{ id: "l1", grade_id: "g1", code: "G1-003", status: "open", opened_on: "2026-11-02" }, { id: "l2", grade_id: "g1", code: "G1-002", status: "dispatched", opened_on: "2026-10-20", dispatched_to: "Exporter", sold_kg: "812.40", sold_amount: "99000.00", sold_recorded_at: "2026-11-01", sold_recorded_by: "u1" }]),
  purchases: table([{ id: "p1", purchased_on: "2026-11-02", farmer_id: "f1", grade_id: "g1", lot_id: "l1", kg: "35.50", price_per_kg: 120, amount: "4260.00", created_by: "u1", point_id: "s1" }], true),
  advances: table([{ id: "a1", paid_on: "2026-11-03", farmer_id: "f1", kind: "payment", amount: "500.5", method: "cash", created_by: "u1" }]),
  seasons: table([]),
  balances: table([{ farmer_id: "f1", due: "3759.50" }]),
  bonuses: table([{ id: "b1", credited_on: "2027-01-20", season_id: "x", farmer_id: "f1", kg: "35.50", rate: "2.00", amount: "71.00", created_by: "u1", created_at: "2027-01-20", voided_at: null, void_reason: null }]),
  plots: table([{ id: "pl1", farmer_id: "f1", name: "Upper field", hectares: "0.75", lat: 7.0621, lng: 38.4767, accuracy_m: 6, created_by: "u1", created_at: "2026-11-10", removed_at: null }]),
  lotCounts: table([{ id: "lc1", lot_id: "l1", book_kg: "35.50", kg: "34.90", note: "Dried", counted_by_name: "Clerk One", created_at: "2026-11-12" }]),
  points: table([{ id: "s1", name: "Market scale", active: true, created_at: "2026-10-01" }]),
  cash: null,
};

describe("coffee tenant export", () => {
  const sheets = tenantExportSheets(data, t, "2026-12-01T10:00:00Z", 50_000);
  const byName = new Map(sheets.map((s) => [s.name, s.rows]));

  it("has an About sheet first and one sheet per record kind", () => {
    expect(sheets.map((s) => s.name)).toEqual(["About", "Farmers", "Purchases", "Advances and payments", "Lots", "Grades", "Seasons", "Places", "Season bonuses", "Plots", "Lots weighed again"]);
    expect(byName.get("About")).toContainEqual(["Purchases", 1, "Only the first 50000 rows; ask for a full copy"]);
    expect(byName.get("About")).toContainEqual(["Seasons", 0, null]);
  });

  it("looks up farmer, grade, lot, place and clerk beside each purchase", () => {
    expect(byName.get("Purchases")?.[1].slice(0, 11)).toEqual(["2026-11-02", 17, "=HYPERLINK(1)", "G1", "G1-003", 35.5, 120, 4260, null, "Market scale", "Clerk One"]);
  });

  it("names advances and payments and keeps money to the cent", () => {
    expect(byName.get("Advances and payments")?.[1].slice(0, 6)).toEqual(["2026-11-03", 17, "=HYPERLINK(1)", "Payment", 500.5, "cash"]);
    expect(byName.get("Farmers")?.[1].slice(0, 6)).toEqual([17, "=HYPERLINK(1)", "Aleta", null, 3759.5, "No"]);
  });

  it("keeps bonuses, plots and lots weighed again", () => {
    expect(byName.get("Season bonuses")?.[1].slice(1, 8)).toEqual([17, "=HYPERLINK(1)", null, 35.5, 2, 71, "Clerk One"]);
    expect(byName.get("Plots")?.[1].slice(2, 7)).toEqual(["Upper field", 0.75, 7.0621, 38.4767, 6]);
    expect(byName.get("Lots weighed again")?.[1].slice(1, 6)).toEqual(["G1-003", 35.5, 34.9, "Dried", "Clerk One"]);
  });

  it("shows what a sent-out lot sold for and who recorded it", () => {
    const [head, open, sold] = byName.get("Lots") ?? [];
    expect(head.slice(7, 11)).toEqual(["Sold kg", "Sold for", "Sale recorded at", "Sale recorded by"]);
    expect(open.slice(7, 11)).toEqual([null, null, null, null]);
    expect(sold.slice(6, 11)).toEqual(["Exporter", 812.4, 99000, "2026-11-01", "Clerk One"]);
  });

  it("lists the cash handed to clerks once the database has it", () => {
    const cash = table([{ id: "m1", user_id: "u1", kind: "returned", amount: "1500.00", note: null, created_by: "u1", created_at: "2026-11-02" }]);
    const rows = tenantExportSheets({ ...data, cash }, t, "2026-12-01T10:00:00Z", 50_000).at(-1)!;
    expect(rows.name).toBe("Cash with clerks");
    expect(rows.rows[1].slice(1, 4)).toEqual(["Clerk One", "Brought back", 1500]);
  });
  it("builds a workbook that keeps formula-looking text as text", () => {
    const file = buildXlsx(sheets);
    expect(file[0]).toBe(0x50); // "PK" zip header
    const body = new TextDecoder().decode(file);
    expect(body).not.toContain("<f>");
    expect(body).toContain("=HYPERLINK(1)");
  });
});
