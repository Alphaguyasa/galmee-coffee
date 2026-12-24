"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { voidBonus } from "@/server/dal/bonus";
import * as dal from "@/server/dal/coffee";
import { recordCash, voidCash } from "@/server/dal/clerk-cash";
import { cardsHref } from "@/lib/card-pages";
import type { CardReply } from "@/lib/card-scan";
import { CARD_CODE } from "@/lib/galmee/farmer-card";
import { MAX_IMPORT_CHARS, planImport } from "@/lib/farmer-import";
import { getSession, getUserId } from "@/server/dal/session";
import {
  advanceSchema,
  cardSchema,
  cashSchema,
  dispatchSchema,
  farmerSchema,
  farmerUpdateSchema,
  formToObject,
  gradeSchema,
  gradeUpdateSchema,
  lotSaleSchema,
  lotSchema,
  pointSchema,
  pointUpdateSchema,
  prepareCardsSchema,
  purchaseSchema,
  SEASON_KEYS,
  SEASON_RULE_KEYS,
  seasonRulesSchema,
  seasonSchema,
  seasonUpdateSchema,
  voidCashSchema,
  voidSchema,
} from "@/server/validation";

/** `error` is a key in the `errors` message namespace. */
export type ActionState = { error?: string; done?: boolean; /** What was recorded, where a slip can be printed for it. */ id?: string } | undefined;

// Server Actions are public endpoints: every one checks the login and validates; the RPCs re-check tenant and role.
async function requireLogin() {
  if (!(await getUserId())) redirect("/login");
}

async function requireManager(): Promise<ActionState> {
  await requireLogin();
  const { profile } = await getSession();
  return profile.role === "staff" ? { error: "not_allowed" } : undefined;
}

export async function addFarmerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireLogin();
  const parsed = farmerSchema.safeParse(formToObject(formData, ["name", "kebele", "phone"]));
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "phone" ? "phone" : "form" };
  const result = await dal.addFarmer(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/farmers");
  redirect(`/farmers/${result.data}`);
}

export async function updateFarmerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = farmerUpdateSchema.safeParse(formToObject(formData, ["farmer", "name", "kebele", "phone", "active"]));
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "phone" ? "phone" : "form" };
  const result = await dal.updateFarmer({ ...parsed.data, active: parsed.data.active === "true" });
  if (!result.ok) return { error: result.error };
  revalidatePath(`/farmers/${parsed.data.farmer}`);
  revalidatePath("/farmers");
  return { done: true };
}

export async function recordPurchaseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireLogin();
  const parsed = purchaseSchema.safeParse(formToObject(formData, ["farmer", "grade", "kg", "price", "moisture", "day", "clientRef", "point"]));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { error: field === "farmer" ? "farmer_not_found" : field === "grade" ? "grade_not_found" : field === "kg" ? "bad_kg" : field === "price" ? "bad_amount" : "form" };
  }
  const result = await dal.recordPurchase(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/");
  revalidatePath("/stock");
  redirect(`/buy?done=${result.data}`);
}

/**
 * Sends one weighing from the offline queue. Safe to repeat: the RPC returns the
 * weighing already recorded for the same client_ref. Never redirects.
 */
export async function syncPurchaseAction(input: Record<string, unknown>): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await getUserId())) return { ok: false, error: "not_logged_in" };
  const parsed = purchaseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "form" };
  let result = await dal.recordPurchase(parsed.data);
  // The weighing matters more than where it was made: when the place was closed while this phone was offline,
  // it is recorded without one instead of being stuck.
  if (!result.ok && result.error === "point_not_found") result = await dal.recordPurchase({ ...parsed.data, point: "" });
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/");
  revalidatePath("/stock");
  return { ok: true };
}

/** The farmer of a scanned card in this business, or `card: null` when the card is unknown or was replaced. */
export async function lookupCardAction(code: string): Promise<CardReply> {
  if (!(await getUserId())) return { ok: false, error: "not_logged_in" };
  if (typeof code !== "string" || !CARD_CODE.test(code)) return { ok: true, card: null };
  const result = await dal.lookupCard(code);
  return result.ok ? { ok: true, card: result.data } : { ok: false, error: result.error };
}

/** The first card of a farmer (any member), or a new one that stops the old card (owner and manager; the RPC checks). */
export async function issueCardAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireLogin();
  const parsed = cardSchema.safeParse(formToObject(formData, ["farmer"]));
  if (!parsed.success) return { error: "form" };
  const result = await dal.issueCard(parsed.data.farmer);
  if (!result.ok) return { error: result.error };
  revalidatePath(`/farmers/${parsed.data.farmer}`);
  revalidatePath("/buy");
  redirect(`/farmers/${parsed.data.farmer}/card`);
}

/** Gives a card to every active farmer (of one kebele, or all) who has none, then shows today's new cards. */
export async function prepareCardsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = prepareCardsSchema.safeParse(formToObject(formData, ["kebele"]));
  if (!parsed.success) return { error: "form" };
  const result = await dal.prepareCards(parsed.data.kebele);
  if (!result.ok) return { error: result.error };
  revalidatePath("/cards");
  revalidatePath("/buy");
  redirect(cardsHref({ kebele: parsed.data.kebele, onlyNew: true, paper: "80", page: 1 }));
}

export async function recordAdvanceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireLogin();
  const parsed = advanceSchema.safeParse(formToObject(formData, ["farmer", "kind", "amount", "method", "note", "clientRef"]));
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "amount" ? "bad_amount" : "form" };
  const result = await dal.recordAdvance(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath(`/farmers/${parsed.data.farmer}`);
  revalidatePath("/pay");
  revalidatePath("/");
  return { done: true, id: result.data };
}

/** Sends money given to a farmer from the offline queue. Safe to repeat, like `syncPurchaseAction`. */
export async function syncMoneyAction(input: Record<string, unknown>): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await getUserId())) return { ok: false, error: "not_logged_in" };
  const parsed = advanceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "form" };
  const result = await dal.recordAdvance(parsed.data);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath(`/farmers/${parsed.data.farmer}`);
  revalidatePath("/pay");
  revalidatePath("/");
  return { ok: true };
}

export async function voidEntryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = voidSchema.safeParse(formToObject(formData, ["id", "farmer", "entry", "reason"]));
  if (!parsed.success) return { error: "reason_required" };
  const { entry, id, reason } = parsed.data;
  const result = entry === "purchase" ? await dal.voidPurchase(id, reason) : entry === "bonus" ? await voidBonus(id, reason) : await dal.voidAdvance(id, reason);
  if (!result.ok) return { error: result.error };
  revalidatePath(`/farmers/${parsed.data.farmer}`);
  revalidatePath("/");
  revalidatePath("/stock");
  return { done: true };
}

/** Cash handed to someone at the scales, or brought back. */
export async function recordCashAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = cashSchema.safeParse(formToObject(formData, ["user", "kind", "amount", "note", "clientRef"]));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { error: field === "amount" ? "bad_amount" : field === "user" ? "person_not_found" : "form" };
  }
  const result = await recordCash(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/cash");
  return { done: true };
}

export async function voidCashAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = voidCashSchema.safeParse(formToObject(formData, ["id", "reason"]));
  if (!parsed.success) return { error: "reason_required" };
  const result = await voidCash(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/cash");
  return { done: true };
}

export async function closeLotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = lotSchema.safeParse(formToObject(formData, ["lot"]));
  if (!parsed.success) return { error: "form" };
  const result = await dal.closeLot(parsed.data.lot);
  if (!result.ok) return { error: result.error };
  revalidatePath("/stock");
  return { done: true };
}

export async function dispatchLotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = dispatchSchema.safeParse(formToObject(formData, ["lot", "to"]));
  if (!parsed.success) return { error: "buyer_required" };
  const result = await dal.dispatchLot(parsed.data.lot, parsed.data.to);
  if (!result.ok) return { error: result.error };
  revalidatePath("/stock");
  return { done: true };
}

/** Records, or corrects, what the buyer weighed and paid for a lot that was sent out. */
export async function recordLotSaleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = lotSaleSchema.safeParse(formToObject(formData, ["lot", "kg", "amount"]));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { error: field === "kg" ? "bad_kg" : field === "amount" ? "bad_amount" : "form" };
  }
  const result = await dal.recordLotSale(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/stock");
  return { done: true };
}

export async function addGradeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = gradeSchema.safeParse(formToObject(formData, ["code", "name", "price"]));
  if (!parsed.success) return { error: "form" };
  const result = await dal.addGrade(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/setup");
  return { done: true };
}

export async function updateGradeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = gradeUpdateSchema.safeParse(formToObject(formData, ["grade", "name", "price", "active"]));
  if (!parsed.success) return { error: "form" };
  const result = await dal.updateGrade({ ...parsed.data, active: parsed.data.active === "true" });
  if (!result.ok) return { error: result.error };
  revalidatePath("/setup");
  return { done: true };
}

function seasonFormError(issues: { message: string }[]): ActionState {
  return { error: issues.some((i) => i.message === "bad_season_dates") ? "bad_season_dates" : "form" };
}

export async function addSeasonAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = seasonSchema.safeParse(formToObject(formData, SEASON_KEYS));
  if (!parsed.success) return seasonFormError(parsed.error.issues);
  const result = await dal.addSeason(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/setup");
  revalidatePath("/letters");
  return { done: true };
}

export async function updateSeasonAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = seasonUpdateSchema.safeParse(formToObject(formData, [...SEASON_KEYS, "season"]));
  if (!parsed.success) return seasonFormError(parsed.error.issues);
  const result = await dal.updateSeason(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/setup");
  revalidatePath("/letters");
  return { done: true };
}

/** `error` is a key in the `farmerImport` message namespace. */
export type ImportState = { error?: string; added?: number; skipped?: number; failed?: number } | undefined;

/** Adds the farmers of a CSV file. Owner and manager only; the file is checked again here, never trusted from the browser. */
export async function importFarmersAction(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const denied = await requireManager();
  if (denied) return { error: "errorRole" };
  const csv = formData.get("csv");
  if (typeof csv !== "string" || csv.trim() === "") return { error: "errorEmpty" };
  if (csv.length > MAX_IMPORT_CHARS) return { error: "errorTooBig" };
  const plan = planImport(csv, await dal.listKnownFarmers());
  if (plan.rows.length === 0) return { error: "errorNothing" };
  const { added, failed } = await dal.importFarmers(plan.rows);
  if (added === 0) return { error: "errorSave" };
  revalidatePath("/farmers");
  return { added, skipped: plan.problems.length, failed };
}

export async function addPointAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = pointSchema.safeParse(formToObject(formData, ["name"]));
  if (!parsed.success) return { error: "name_required" };
  const result = await dal.addPoint(parsed.data.name);
  if (!result.ok) return { error: result.error };
  revalidatePath("/setup");
  revalidatePath("/buy");
  return { done: true };
}

export async function updatePointAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = pointUpdateSchema.safeParse(formToObject(formData, ["point", "name", "active"]));
  if (!parsed.success) return { error: "name_required" };
  const result = await dal.updatePoint({ ...parsed.data, active: parsed.data.active === "true" });
  if (!result.ok) return { error: result.error };
  revalidatePath("/setup");
  revalidatePath("/buy");
  return { done: true };
}

export async function saveSeasonRulesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const denied = await requireManager();
  if (denied) return denied;
  const parsed = seasonRulesSchema.safeParse(formToObject(formData, [...SEASON_RULE_KEYS]));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message === "bad_season_rules" ? "bad_season_rules" : "form" };
  const { tenant } = await getSession();
  const result = await dal.saveSeasonRules(tenant.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  return { done: true };
}
