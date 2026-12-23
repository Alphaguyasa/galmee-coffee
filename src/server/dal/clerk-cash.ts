import "server-only";
import { coffeeErrorKey } from "@/lib/coffee-errors";
import { createClient } from "@/lib/supabase/server";
import { readAll, type Result } from "./coffee";

// Cash handed to the people at the scales and counted back (cf_cash_moves, cf_cash_held).

export type CashHeldDTO = { userId: string; name: string; active: boolean; given: number; returned: number; paid: number; /** Negative: paid out more than was given. */ held: number };
export type CashMoveDTO = { id: string; userId: string; kind: "given" | "returned"; amount: number; note: string | null; at: string; voidReason: string | null };

/** What each person should still have in hand; a clerk gets only the own line. */
export async function listCashHeld(): Promise<CashHeldDTO[]> {
  const { data, error } = await (await createClient()).rpc("cf_cash_held");
  if (error) throw new Error("load cash held");
  return data.map((r) => ({
    userId: r.user_id, name: r.full_name, active: r.active, given: Number(r.given), returned: Number(r.returned), paid: Number(r.paid), held: Number(r.held),
  }));
}

const MOVES_SHOWN = 60;

/** The latest handovers, newest first, or `all` of them; a clerk gets only the own ones. */
export async function listCashMoves(all = false): Promise<{ moves: CashMoveDTO[]; more: boolean }> {
  const supabase = await createClient();
  const rows = await readAll<{ id: string; user_id: string; kind: string; amount: number; note: string | null; created_at: string; void_reason: string | null }>(
    (a, b) => supabase.from("cf_cash_moves").select("id, user_id, kind, amount, note, created_at, void_reason").order("created_at", { ascending: false }).order("id").range(a, all ? b : MOVES_SHOWN),
  );
  const moves = (all ? rows : rows.slice(0, MOVES_SHOWN)).map((r): CashMoveDTO => ({ id: r.id, userId: r.user_id, kind: r.kind as CashMoveDTO["kind"], amount: Number(r.amount), note: r.note, at: r.created_at, voidReason: r.void_reason }));
  return { moves, more: rows.length > moves.length };
}

export async function recordCash(i: { user: string; kind: string; amount: number; note: string; clientRef: string }): Promise<Result> {
  const { error } = await (await createClient()).rpc("cf_record_cash", { p_user: i.user, p_kind: i.kind, p_amount: i.amount, p_note: i.note, p_client_ref: i.clientRef });
  return error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined };
}

export async function voidCash(i: { id: string; reason: string }): Promise<Result> {
  const { error } = await (await createClient()).rpc("cf_void_cash", { p_move: i.id, p_reason: i.reason });
  return error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined };
}
