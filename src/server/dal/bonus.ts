import "server-only";
import { coffeeErrorKey } from "@/lib/coffee-errors";
import { createClient } from "@/lib/supabase/server";
import { readAll, type Result } from "./coffee";
import { getSession } from "./session";

/**
 * Season bonuses on the farmers' accounts (`cf_bonuses`). Newer than the generated types; a database without it says the table
 * is unknown, and then the bonus stays what it was: a line on letters and settlement sheets.
 */
type Failure = { message: string; code?: string } | null;
type Row = { farmer_id: string; amount: number | string };
type Rows = { eq(column: string, value: string): Rows; is(column: string, value: null): Rows; order(column: string): Rows; range(a: number, b: number): PromiseLike<{ data: Row[] | null; error: Failure }> };
type Db = {
  from(table: "cf_bonuses"): { select(columns: string): Rows };
  rpc(fn: "cf_credit_bonus", args: { p_season: string }): PromiseLike<{ data: { farmers: number; amount: number | string }[] | null; error: Failure }>;
  rpc(fn: "cf_void_bonus", args: { p_bonus: string; p_reason: string }): PromiseLike<{ error: Failure }>;
};
const db = async () => (await createClient()) as unknown as Db;

/** Who has the bonus of this season on the account, with the amount; null when this database cannot keep it. */
export async function creditedBonuses(season: string): Promise<Map<string, number> | null> {
  await getSession();
  const supabase = await db();
  const page = (a: number, b: number) => supabase.from("cf_bonuses").select("farmer_id, amount").eq("season_id", season).is("voided_at", null).order("id").range(a, b);
  const { error } = await page(0, 0);
  if (error?.code === "PGRST205" || error?.code === "42P01") return null;
  return new Map((await readAll<Row>(page, 50_000)).map((r) => [r.farmer_id, Number(r.amount)]));
}

export async function creditBonus(season: string): Promise<Result<{ farmers: number; amount: number }>> {
  const { data, error } = await (await db()).rpc("cf_credit_bonus", { p_season: season });
  if (error) return { ok: false, error: coffeeErrorKey(error.message) };
  return { ok: true, data: { farmers: data?.[0]?.farmers ?? 0, amount: Number(data?.[0]?.amount ?? 0) } };
}

export async function voidBonus(id: string, reason: string): Promise<Result<void>> {
  const { error } = await (await db()).rpc("cf_void_bonus", { p_bonus: id, p_reason: reason });
  return error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined };
}
