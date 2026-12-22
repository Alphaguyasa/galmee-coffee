import "server-only";
import { coffeeErrorKey } from "@/lib/coffee-errors";
import { createClient } from "@/lib/supabase/server";
import type { Result } from "./coffee";

/**
 * Cash handed to the people at the scales and counted back (cf_cash_moves, cf_cash_held). Newer than the generated
 * types, so calls go through a narrow local type; while the database does not have it yet, reads answer null and the
 * screens stay hidden.
 */
type Reply = { data: unknown; error: { message: string; code?: string } | null };
type Db = {
  rpc(fn: "cf_cash_held" | "cf_record_cash" | "cf_void_cash", args?: Record<string, unknown>): PromiseLike<Reply>;
  from(table: "cf_cash_moves"): { select(columns: string): { order(column: string, opts: { ascending: boolean }): { limit(n: number): PromiseLike<Reply> } } };
};
const db = async () => (await createClient()) as unknown as Db;

const MISSING = new Set(["PGRST202", "PGRST205", "42P01", "42883"]);

export type CashHeldDTO = { userId: string; name: string; active: boolean; given: number; returned: number; paid: number; /** Negative: paid out more than was given. */ held: number };
export type CashMoveDTO = { id: string; userId: string; kind: "given" | "returned"; amount: number; note: string | null; at: string; voidReason: string | null };

/** What each person should still have in hand; a clerk gets only the own line. Null when the database has no handovers yet. */
export async function listCashHeld(): Promise<CashHeldDTO[] | null> {
  const { data, error } = await (await db()).rpc("cf_cash_held");
  if (error) {
    if (MISSING.has(error.code ?? "")) return null;
    throw new Error("load cash held");
  }
  type Row = { user_id: string; full_name: string; active: boolean; given: number | string; returned: number | string; paid: number | string; held: number | string };
  return (data as Row[]).map((r) => ({
    userId: r.user_id, name: r.full_name, active: r.active, given: Number(r.given), returned: Number(r.returned), paid: Number(r.paid), held: Number(r.held),
  }));
}

/** The latest handovers, newest first; a clerk gets only the own ones. */
export async function listCashMoves(limit = 60): Promise<CashMoveDTO[]> {
  const { data, error } = await (await db()).from("cf_cash_moves").select("id, user_id, kind, amount, note, created_at, void_reason").order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error("load cash moves");
  type Row = { id: string; user_id: string; kind: CashMoveDTO["kind"]; amount: number | string; note: string | null; created_at: string; void_reason: string | null };
  return (data as Row[]).map((r) => ({ id: r.id, userId: r.user_id, kind: r.kind, amount: Number(r.amount), note: r.note, at: r.created_at, voidReason: r.void_reason }));
}

export async function recordCash(i: { user: string; kind: string; amount: number; note: string; clientRef: string }): Promise<Result> {
  const { error } = await (await db()).rpc("cf_record_cash", { p_user: i.user, p_kind: i.kind, p_amount: i.amount, p_note: i.note || null, p_client_ref: i.clientRef });
  return error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined };
}

export async function voidCash(i: { id: string; reason: string }): Promise<Result> {
  const { error } = await (await db()).rpc("cf_void_cash", { p_move: i.id, p_reason: i.reason });
  return error ? { ok: false, error: coffeeErrorKey(error.message) } : { ok: true, data: undefined };
}
