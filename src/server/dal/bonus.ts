import "server-only";
import { coffeeErrorKey } from "@/lib/coffee-errors";
import { createClient } from "@/lib/supabase/server";
import { readAll, type Result } from "./coffee";
import { getSession } from "./session";

/**
 * Season bonuses on the farmers' accounts (`cf_bonuses`).
 */
type Failure = { message: string; code?: string } | null;
type Row = { farmer_id: string; amount: number | string };

/** Who has the bonus of this season on the account, with the amount; null when this database cannot keep it. */
export async function creditedBonuses(season: string): Promise<Map<string, number> | null> {
  await getSession();
  const supabase = await createClient();
  const page = (a: number, b: number) => supabase.from("cf_bonuses").select("farmer_id, amount").eq("season_id", season).is("voided_at", null).order("id").range(a, b);
  const { error } = await page(0, 0);
  if (error?.code === "PGRST205" || error?.code === "42P01") return null;
  return new Map((await readAll<Row>(page, 50_000)).map((r) => [r.farmer_id, Number(r.amount)]));
}

export async function creditBonus(season: string): Promise<Result<{ farmers: number; amount: number }>> {
  const { data, error } = await (await createClient()).rpc("cf_credit_bonus", { p_season: season });
  if (error) return { ok: false, error: coffeeErrorKey(error.message) };
  return { ok: true, data: { farmers: data?.[0]?.farmers ?? 0, amount: Number(data?.[0]?.amount ?? 0) } };
}

export async function voidBonus(id: string, reason: string): Promise<Result<void>> {
  const { error } = await (await createClient()).rpc("cf_void_bonus", { p_bonus: id, p_reason: reason });
  return error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined };
}
