import "server-only";
import { coffeeErrorKey } from "@/lib/coffee-errors";
import type { Plot } from "@/lib/plots";
import { createClient } from "@/lib/supabase/server";
import type { Result } from "./coffee";
import { getSession } from "./session";

/**
 * Fields of the farmers (`cf_farmer_plots`). Newer than the generated types; a database without it says the table is unknown,
 * and then nothing about fields is shown.
 */
type Failure = { message: string; code?: string } | null;
type Row = { id: string; farmer_id: string; name: string | null; lat: number | string; lng: number | string; hectares: number | string | null; accuracy_m: number | null };
type Rows = {
  in(column: string, values: string[]): Rows;
  is(column: string, value: null): Rows;
  order(column: string): Rows;
  range(from: number, to: number): PromiseLike<{ data: Row[] | null; error: Failure }>;
};
type Db = {
  from(table: "cf_farmer_plots"): { select(columns: string): Rows };
  rpc(fn: "cf_add_plot", args: { p_farmer: string; p_lat: number; p_lng: number; p_hectares: number | null; p_name: string | null; p_accuracy: number | null; p_client_ref: string }): PromiseLike<{ error: Failure }>;
  rpc(fn: "cf_remove_plot", args: { p_plot: string }): PromiseLike<{ error: Failure }>;
};
const db = async () => (await createClient()) as unknown as Db;
/** Ids travel in the address of the request, which has a limit. */
const ASK = 100;

/** The fields of these farmers; null when this database cannot keep them. */
export async function listPlots(farmers: readonly string[]): Promise<Plot[] | null> {
  await getSession();
  const supabase = await db();
  const rows: Row[] = [];
  for (let i = 0; i < farmers.length; i += ASK) {
    // At most 20 fields a farmer, so 100 farmers can pass the 1000 rows of one answer.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("cf_farmer_plots").select("id, farmer_id, name, lat, lng, hectares, accuracy_m").in("farmer_id", farmers.slice(i, i + ASK)).is("removed_at", null).order("created_at").order("id").range(from, from + 999);
      if (error?.code === "PGRST205" || error?.code === "42P01") return null;
      if (error || !data) throw new Error("load plots");
      rows.push(...data);
      if (data.length < 1000) break;
    }
  }
  return rows.map((r) => ({ id: r.id, farmerId: r.farmer_id, name: r.name, lat: Number(r.lat), lng: Number(r.lng), hectares: r.hectares === null ? null : Number(r.hectares), accuracy: r.accuracy_m }));
}

const answer = (error: Failure): Result => (error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined });

export async function addPlot(i: { farmer: string; lat: number; lng: number; hectares: number | null; name: string; accuracy: number | null; clientRef: string }): Promise<Result> {
  const { error } = await (await db()).rpc("cf_add_plot", { p_farmer: i.farmer, p_lat: i.lat, p_lng: i.lng, p_hectares: i.hectares, p_name: i.name || null, p_accuracy: i.accuracy, p_client_ref: i.clientRef });
  return answer(error);
}

export async function removePlot(plot: string): Promise<Result> {
  return answer((await (await db()).rpc("cf_remove_plot", { p_plot: plot })).error);
}
