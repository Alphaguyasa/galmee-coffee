import "server-only";
import { rpcErrorKey } from "@/lib/coffee-errors";
import type { Plot } from "@/lib/plots";
import { createClient } from "@/lib/supabase/server";
import type { Result } from "./coffee";
import { getSession } from "./session";

/**
 * Fields of the farmers (`cf_farmer_plots`).
 */
type Failure = { message: string; code?: string } | null;
type Row = { id: string; farmer_id: string; name: string | null; lat: number | string; lng: number | string; hectares: number | string | null; accuracy_m: number | null };
/** Ids travel in the address of the request, which has a limit. */
const ASK = 100;

/** The fields of these farmers; null when this database cannot keep them. */
export async function listPlots(farmers: readonly string[]): Promise<Plot[] | null> {
  await getSession();
  const supabase = await createClient();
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

const answer = ({ error, status }: { error: Failure; status: number }): Result => (error ? { ok: false, error: rpcErrorKey(error.message, status) } : { ok: true, data: undefined });

export async function addPlot(i: { farmer: string; lat: number; lng: number; hectares: number | null; name: string; accuracy: number | null; clientRef: string }): Promise<Result> {
  return answer(await (await createClient()).rpc("cf_add_plot", { p_farmer: i.farmer, p_lat: i.lat, p_lng: i.lng, p_hectares: i.hectares ?? undefined, p_name: i.name || undefined, p_accuracy: i.accuracy ?? undefined, p_client_ref: i.clientRef }));
}

export async function removePlot(plot: string): Promise<Result> {
  return answer(await (await createClient()).rpc("cf_remove_plot", { p_plot: plot }));
}
