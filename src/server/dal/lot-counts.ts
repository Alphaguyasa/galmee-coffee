import "server-only";
import { coffeeErrorKey } from "@/lib/coffee-errors";
import type { LotCount } from "@/lib/lot-count";
import { createClient } from "@/lib/supabase/server";
import type { Result } from "./coffee";
import { getSession } from "./session";

/**
 * Lots weighed again in the warehouse (`cf_lot_counts`). Newer than the generated types; a database without it says the table
 * is unknown, and then nothing about it is shown.
 */
type Failure = { message: string; code?: string } | null;
type Row = { id: string; lot_id: string; kg: number | string; book_kg: number | string; note: string | null; counted_by_name: string | null; created_at: string };
type Rows = { eq(column: string, value: string): Rows; order(column: string, o: { ascending: boolean }): Rows; limit(n: number): PromiseLike<{ data: Row[] | null; error: Failure }> };
type Db = {
  from(table: "cf_lot_counts"): { select(columns: string): Rows };
  rpc(fn: "cf_count_lot", args: { p_lot: string; p_kg: number; p_note: string | null; p_client_ref: string }): PromiseLike<{ error: Failure }>;
};
const db = async () => (await createClient()) as unknown as Db;
const toCount = (r: Row): LotCount => ({ id: r.id, kg: Number(r.kg), bookKg: Number(r.book_kg), note: r.note, by: r.counted_by_name, at: r.created_at });

/** Newest first; of one lot, or of all. Null when this database cannot keep them. */
async function read(lot?: string): Promise<Row[] | null> {
  await getSession();
  const all = (await db()).from("cf_lot_counts").select("id, lot_id, kg, book_kg, note, counted_by_name, created_at");
  const { data, error } = await (lot ? all.eq("lot_id", lot) : all).order("created_at", { ascending: false }).limit(lot ? 50 : 1000);
  if (error?.code === "PGRST205" || error?.code === "42P01") return null;
  if (error || !data) throw new Error("load lot counts");
  return data;
}

export async function listLotCounts(lot: string): Promise<LotCount[] | null> {
  return (await read(lot))?.map(toCount) ?? null;
}

/** The latest count of every lot that has one. */
export async function latestLotCounts(): Promise<Map<string, LotCount>> {
  const latest = new Map<string, LotCount>();
  for (const r of (await read()) ?? []) if (!latest.has(r.lot_id)) latest.set(r.lot_id, toCount(r));
  return latest;
}

export async function countLot(i: { lot: string; kg: number; note: string; clientRef: string }): Promise<Result> {
  const { error } = await (await db()).rpc("cf_count_lot", { p_lot: i.lot, p_kg: i.kg, p_note: i.note || null, p_client_ref: i.clientRef });
  return error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined };
}
