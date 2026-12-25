import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "./session";

/** Rows read per request (the API returns at most 1000) and the most read from one table. */
const PAGE = 1000;
export const EXPORT_ROW_CAP = 50_000;

type Table = "profiles" | "cf_grades" | "cf_farmers" | "cf_lots" | "cf_purchases" | "cf_advances" | "cf_seasons" | "cf_points" | "cf_cash_moves" | "cf_farmer_balances" | "cf_bonuses" | "cf_farmer_plots" | "cf_lot_counts";

type Query = {
  order(column: string): Query;
  range(from: number, to: number): PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>;
};

export type ExportTable = { rows: Record<string, unknown>[]; truncated: boolean };

export type TenantExportDTO = {
  tenantName: string;
  staff: ExportTable;
  grades: ExportTable;
  farmers: ExportTable;
  lots: ExportTable;
  purchases: ExportTable;
  advances: ExportTable;
  seasons: ExportTable;
  points: ExportTable;
  cash: ExportTable;
  balances: ExportTable;
  bonuses: ExportTable;
  plots: ExportTable;
  lotCounts: ExportTable;
};

export type ExportResult = { ok: true; data: TenantExportDTO } | { ok: false; code: "forbidden" | "generic" };

/**
 * Everything this coffee buyer has in Galmee, for the owner to keep or take elsewhere.
 * Row-level security limits every read to the caller's own business; the owner check is
 * here because the file holds every farmer's phone number and money.
 */
export async function exportTenantData(): Promise<ExportResult> {
  const session = await getSession();
  if (session.profile.role !== "owner") return { ok: false, code: "forbidden" };
  // Read-only, column lists fixed in this file; a loose builder type covers every table alike.
  const db = (await createClient()) as unknown as { from(table: Table): { select(columns: string): Query } };

  async function readAll(table: Table, columns: string, order: string): Promise<ExportTable> {
    // A unique last sort key keeps pages from repeating or skipping rows.
    const keys = order === "id" || !columns.split(", ").includes("id") ? [order] : [order, "id"];
    const sorted = (q: Query) => keys.reduce((acc, k) => acc.order(k), q);
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; from < EXPORT_ROW_CAP; from += PAGE) {
      const to = Math.min(from + PAGE, EXPORT_ROW_CAP) - 1;
      const { data, error } = await sorted(db.from(table).select(columns)).range(from, to);
      if (error) throw new Error(`export_${table}`, { cause: error.code });
      const page = (data ?? []) as unknown as Record<string, unknown>[];
      rows.push(...page);
      if (page.length < to - from + 1) return { rows, truncated: false };
    }
    // Exactly at the cap: one more read tells whether anything was left out.
    const { data, error } = await sorted(db.from(table).select(order)).range(EXPORT_ROW_CAP, EXPORT_ROW_CAP);
    if (error) throw new Error(`export_${table}`);
    return { rows, truncated: (data ?? []).length > 0 };
  }

  try {
    const [staff, grades, farmers, lots, purchases, advances, seasons, points, cash, balances, bonuses, plots, lotCounts] = await Promise.all([
      readAll("profiles", "user_id, full_name", "user_id"),
      readAll("cf_grades", "id, code, name, default_price, active, created_at", "code"),
      readAll("cf_farmers", "id, farmer_no, name, kebele, phone, active, created_at", "farmer_no"),
      readAll("cf_lots", "id, grade_id, code, status, opened_on, closed_at, dispatched_at, dispatched_to, sold_kg, sold_amount, sold_recorded_at, sold_recorded_by, created_at", "created_at"),
      readAll(
        "cf_purchases",
        "id, purchased_on, farmer_id, grade_id, lot_id, kg, price_per_kg, amount, moisture_note, point_id, created_by, created_at, voided_at, void_reason, client_ref",
        "created_at",
      ),
      readAll("cf_advances", "id, paid_on, farmer_id, kind, amount, method, note, created_by, created_at, voided_at, void_reason, client_ref", "created_at"),
      readAll("cf_seasons", "id, name, starts_on, ends_on, bonus_per_kg, ceiling_per_kg, opens_on", "starts_on"),
      readAll("cf_points", "id, name, active, created_at", "name"),
      readAll("cf_cash_moves", "id, user_id, kind, amount, note, created_by, created_at, voided_at, void_reason, client_ref", "created_at"),
      readAll("cf_farmer_balances", "farmer_id, due", "farmer_id"),
      readAll("cf_bonuses", "id, credited_on, season_id, farmer_id, kg, rate, amount, created_by, created_at, voided_at, void_reason", "created_at"),
      readAll("cf_farmer_plots", "id, farmer_id, name, hectares, lat, lng, accuracy_m, created_by, created_at, removed_at", "created_at"),
      readAll("cf_lot_counts", "id, lot_id, book_kg, kg, note, counted_by_name, created_at", "created_at"),
    ]);
    return { ok: true, data: { tenantName: session.tenant.name, staff, grades, farmers, lots, purchases, advances, seasons, points, cash, balances, bonuses, plots, lotCounts } };
  } catch {
    return { ok: false, code: "generic" };
  }
}
