import "server-only";
import { phoneSearch } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";
import { chosenFarmerError, coffeeErrorKey, rpcErrorKey } from "@/lib/coffee-errors";
import { advanceRisk, DEFAULT_RULES, lastSeasonWindow, seasonWindow, type RiskBoard, type SeasonRules, type SeasonWindow } from "@/lib/advance-risk";
import type { ScanFarmer } from "@/lib/card-scan";
import { parseFarmerCardNumber } from "@/lib/galmee/farmer-card";
import { dayStartUtc } from "@/lib/galmee/eth-calendar";
import { addDays } from "@/lib/day";
import type { ImportRow, KnownFarmer } from "@/lib/farmer-import";
import { lotOrigin, type LotOrigin } from "@/lib/lot-origin";
import type { LotSale } from "@/lib/lot-sale";
import { byClerk, byKebele, type ClerkLine, type KebeleLine, type MoneyRow, type PurchaseRow as PeriodPurchase } from "@/lib/period-breakdown";

export type Result<T = void> = { ok: true; data: T } | { ok: false; error: string };

// Typed by the generated database types (core + cf_* tables, views and functions).
async function db() {
  return createClient();
}

function failure(message: string | undefined): Result<never> {
  return { ok: false, error: coffeeErrorKey(message) };
}

const toNumber = (v: unknown) => Number(v ?? 0);

export type GradeDTO = { id: string; code: string; name: string; defaultPrice: number; active: boolean };
export type FarmerDTO = { id: string; no: number; name: string; kebele: string; phone: string | null; active: boolean };
export type FarmerRowDTO = FarmerDTO & { due: number; kg: number };
export type BalanceDTO = { kg: number; bought: number; advanced: number; paid: number; due: number; /** Season bonuses put on the account. */ bonus: number };
export type StatementLineDTO = {
  id: string;
  day: string;
  entry: "purchase" | "advance" | "payment" | "bonus";
  label: string | null;
  kg: number | null;
  price: number | null;
  moisture: string | null;
  method: string | null;
  credit: number;
  debit: number;
  balance: number;
  voided: boolean;
  voidReason: string | null;
};
export type DailyGradeDTO = { gradeId: string; code: string; name: string; purchases: number; farmers: number; kg: number; amount: number; avgPrice: number };
export type DayPurchaseDTO = { id: string; farmerId: string; farmer: string; grade: string; kg: number; price: number; amount: number; lot: string };
export type ReceiptDTO = DayPurchaseDTO & { day: string; moisture: string | null; due: number; phone: string | null; voided: boolean };
export type StockDTO = { gradeId: string; code: string; name: string; kgOnHand: number; costOnHand: number; kgDispatched: number };
export type LotDTO = { id: string; code: string; grade: string; status: "open" | "closed" | "dispatched"; openedOn: string; dispatchedTo: string | null; kg: number; amount: number; purchases: number; sale: LotSale | null };

type FarmerRow = { id: string; farmer_no: number; name: string; kebele: string; phone: string | null; active: boolean };
const FARMER_COLUMNS = "id, farmer_no, name, kebele, phone, active";
const toFarmer = (r: FarmerRow): FarmerDTO => ({ id: r.id, no: r.farmer_no, name: r.name, kebele: r.kebele, phone: r.phone, active: r.active });

export async function listGrades(activeOnly = false): Promise<GradeDTO[]> {
  const supabase = await db();
  let query = supabase.from("cf_grades").select("id, code, name, default_price, active").order("code");
  if (activeOnly) query = query.eq("active", true);
  const { data, error } = await query;
  if (error) throw new Error("load grades");
  return (data as { id: string; code: string; name: string; default_price: number; active: boolean }[]).map((g) => ({
    id: g.id, code: g.code, name: g.name, defaultPrice: toNumber(g.default_price), active: g.active,
  }));
}

/** Characters with meaning in a PostgREST `or` filter or an ILIKE pattern are dropped from the search text. */
function searchTerm(raw: string): string {
  return raw.replace(/[,()*%_\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

const LIST_LIMIT = 50;

/** Farmers by name, the first fifty unless `all`. */
export async function searchFarmers(q: string, all = false): Promise<{ rows: FarmerRowDTO[]; more: boolean }> {
  const supabase = await db();
  const term = searchTerm(q);
  let filter = "";
  if (term) {
    // "42" may be a number or part of a phone; "F-0042" is the number printed on the farmer's card.
    const no = parseFarmerCardNumber(term);
    const number = no === null ? "" : `,farmer_no.eq.${no}`;
    filter = `name.ilike.*${term}*,phone.ilike.*${phoneSearch(term) ?? term}*,kebele.ilike.*${term}*${number}`;
  }
  const found = await readAll<FarmerRow>((a, b) => {
    const query = supabase.from("cf_farmers").select(FARMER_COLUMNS);
    return (filter ? query.or(filter) : query).order("name").order("id").range(a, all ? b : LIST_LIMIT);
  });
  const rows = all ? found : found.slice(0, LIST_LIMIT);
  const balances = new Map<string, { due: number; kg: number }>();
  if (rows.length) {
    type Balance = { farmer_id: string; due: number; kg: number };
    const bal = await readAll<Balance>((a, b) => {
      const query = supabase.from("cf_farmer_balances").select("farmer_id, due, kg");
      // Many ids would not fit in the address.
      return (all ? query : query.in("farmer_id", rows.map((r) => r.id))).order("farmer_id").range(a, b);
    });
    for (const b of bal) balances.set(b.farmer_id, { due: toNumber(b.due), kg: toNumber(b.kg) });
  }
  return {
    rows: rows.map((r) => ({ ...toFarmer(r), due: balances.get(r.id)?.due ?? 0, kg: balances.get(r.id)?.kg ?? 0 })),
    more: found.length > rows.length,
  };
}

/** The farmers this business still has to pay for their coffee, the biggest amount first. */
export async function listFarmersToPay(): Promise<FarmerRowDTO[]> {
  const supabase = await db();
  const [balances, farmers] = await Promise.all([
    readAll<{ farmer_id: string; due: number; kg: number }>((a, b) =>
      supabase.from("cf_farmer_balances").select("farmer_id, due, kg").gt("due", 0).order("due", { ascending: false }).order("farmer_id").range(a, b),
    ),
    readAll<FarmerRow>((a, b) => supabase.from("cf_farmers").select(FARMER_COLUMNS).order("id").range(a, b)),
  ]);
  const byId = new Map(farmers.map((f) => [f.id, f]));
  return balances.flatMap((b) => {
    const f = byId.get(b.farmer_id);
    return f ? [{ ...toFarmer(f), due: toNumber(b.due), kg: toNumber(b.kg) }] : [];
  });
}

/** How many farmers still have to be paid, and how much together. */
export async function getToPay(): Promise<{ farmers: number; amount: number }> {
  const owed = Object.values(await listDues()).filter((d) => d > 0);
  return { farmers: owed.length, amount: Math.round(owed.reduce((n, d) => n + d * 100, 0)) / 100 };
}

/** Compact list of active farmers for the buying form, which filters and reads cards on the phone (also offline). */
export async function listActiveFarmers(): Promise<ScanFarmer[]> {
  const supabase = await db();
  type Row = { id: string; farmer_no: number; name: string; kebele: string; phone: string | null; card_code: string | null };
  const data = await readAll<Row>((a, b) => supabase.from("cf_farmers").select("id, farmer_no, name, kebele, phone, card_code").eq("active", true).order("name").order("id").range(a, b));
  return data.map((f) => ({ id: f.id, no: f.farmer_no, name: f.name, kebele: f.kebele, phone: f.phone, cardCode: f.card_code }));
}

/** The active farmer whose current card has this code, with what is due; null when there is none in this business. */
export async function lookupCard(code: string): Promise<Result<{ farmer: ScanFarmer; due: number } | null>> {
  type Card = { found: boolean; farmer_id: string; farmer_no: number; name: string; kebele: string; due: number };
  const result = await rpc<Card>("cf_lookup_card", { p_code: code });
  if (!result.ok) return result;
  const c = result.data;
  return { ok: true, data: c?.found ? { farmer: { id: c.farmer_id, no: c.farmer_no, name: c.name, kebele: c.kebele, phone: null, cardCode: code }, due: toNumber(c.due) } : null };
}

export async function getFarmer(id: string): Promise<{ farmer: FarmerDTO; balance: BalanceDTO; lines: StatementLineDTO[] } | null> {
  const supabase = await db();
  const [farmerRes, balanceRes, linesRes] = await Promise.all([
    supabase.from("cf_farmers").select(FARMER_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("cf_farmer_balances").select("kg, bought, advanced, paid, due").eq("farmer_id", id).maybeSingle(),
    supabase.rpc("cf_farmer_statement", { p_farmer: id }),
  ]);
  if (farmerRes.error || balanceRes.error || linesRes.error) throw new Error("load farmer");
  if (!farmerRes.data) return null;
  const b = (balanceRes.data ?? {}) as Record<string, unknown>;
  // What is due beyond coffee, loans and payments is bonus; the view has its own column for it only in newer databases.
  const bonus = Math.round((toNumber(b.due) - toNumber(b.bought) + toNumber(b.advanced) + toNumber(b.paid)) * 100) / 100;
  type LineRow = Omit<StatementLineDTO, "voidReason"> & { void_reason: string | null };
  return {
    farmer: toFarmer(farmerRes.data as FarmerRow),
    balance: { kg: toNumber(b.kg), bought: toNumber(b.bought), advanced: toNumber(b.advanced), paid: toNumber(b.paid), due: toNumber(b.due), bonus },
    lines: (linesRes.data as LineRow[]).map((l) => ({
      id: l.id, day: l.day, entry: l.entry, label: l.label, moisture: l.moisture, method: l.method,
      kg: l.kg === null ? null : toNumber(l.kg), price: l.price === null ? null : toNumber(l.price),
      credit: toNumber(l.credit), debit: toNumber(l.debit), balance: toNumber(l.balance), voided: l.voided, voidReason: l.void_reason,
    })),
  };
}

export type FarmerCardDTO = { no: number; name: string; kebele: string; code: string | null; issuedAt: string | null };
const CARD_COLUMNS = "farmer_no, name, kebele, card_code, card_issued_at";
type CardRow = { farmer_no: number; name: string; kebele: string; card_code: string | null; card_issued_at: string | null };
const toCard = (r: CardRow): FarmerCardDTO => ({ no: r.farmer_no, name: r.name, kebele: r.kebele, code: r.card_code, issuedAt: r.card_issued_at });

export async function getFarmerCard(id: string): Promise<FarmerCardDTO | null> {
  const supabase = await db();
  const { data, error } = await supabase.from("cf_farmers").select(CARD_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("load card");
  return data && toCard(data);
}

type CardScope = { kebele: string; /** Only cards made on or after this day. */ issuedFrom: string | null };

/** Active farmers with a card in this scope, and those of the kebele still without one. */
export async function countCards({ kebele, issuedFrom }: CardScope): Promise<{ ready: number; missing: number }> {
  const supabase = await db();
  const farmers = () => {
    const query = supabase.from("cf_farmers").select("id", { count: "exact", head: true }).eq("active", true);
    return kebele ? query.eq("kebele", kebele) : query;
  };
  const withCard = farmers().not("card_code", "is", null);
  const [ready, missing] = await Promise.all([
    issuedFrom ? withCard.gte("card_issued_at", dayStartUtc(issuedFrom)) : withCard,
    farmers().is("card_code", null),
  ]);
  if (ready.error || missing.error) throw new Error("count cards");
  return { ready: ready.count ?? 0, missing: missing.count ?? 0 };
}

/** One print page of cards, by kebele and farmer number. */
export async function listCards({ kebele, issuedFrom, from, count }: CardScope & { from: number; count: number }): Promise<FarmerCardDTO[]> {
  const supabase = await db();
  let query = supabase.from("cf_farmers").select(CARD_COLUMNS).eq("active", true).not("card_code", "is", null);
  if (kebele) query = query.eq("kebele", kebele);
  if (issuedFrom) query = query.gte("card_issued_at", dayStartUtc(issuedFrom));
  const { data, error } = await query.order("kebele").order("farmer_no").range(from, from + count - 1);
  if (error) throw new Error("load cards");
  return data.map(toCard);
}

/** Kebeles with active farmers, for the card print filter. */
export async function listKebeles(): Promise<string[]> {
  const supabase = await db();
  const rows = await readAll<{ kebele: string }>((a, b) => supabase.from("cf_farmers").select("kebele").eq("active", true).order("id").range(a, b));
  return [...new Set(rows.map((r) => r.kebele))].sort((a, b) => a.localeCompare(b));
}

export async function dailyByGrade(day: string): Promise<DailyGradeDTO[]> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("cf_daily_by_grade", { p_day: day });
  if (error) throw new Error("load daily");
  return (data as { grade_id: string; code: string; name: string; purchases: number; farmers: number; kg: number; amount: number; avg_price: number }[]).map((r) => ({
    gradeId: r.grade_id, code: r.code, name: r.name, purchases: toNumber(r.purchases), farmers: toNumber(r.farmers), kg: toNumber(r.kg), amount: toNumber(r.amount), avgPrice: toNumber(r.avg_price),
  }));
}

type PurchaseRow = {
  id: string; farmer_id: string; kg: number; price_per_kg: number; amount: number; purchased_on: string; moisture_note: string | null;
  cf_farmers: { name: string }; cf_grades: { name: string }; cf_lots: { code: string };
};
const PURCHASE_COLUMNS = "id, farmer_id, kg, price_per_kg, amount, purchased_on, moisture_note, cf_farmers(name), cf_grades(name), cf_lots(code)";
const toPurchase = (r: PurchaseRow): DayPurchaseDTO => ({
  id: r.id, farmerId: r.farmer_id, farmer: r.cf_farmers.name, grade: r.cf_grades.name, lot: r.cf_lots.code,
  kg: toNumber(r.kg), price: toNumber(r.price_per_kg), amount: toNumber(r.amount),
});

/** Every weighing of the day, newest first: a busy harvest day over several scales passes a few hundred. */
export async function dayPurchases(day: string): Promise<DayPurchaseDTO[]> {
  const supabase = await db();
  const rows = await readAll<PurchaseRow>((a, b) =>
    supabase.from("cf_purchases").select(PURCHASE_COLUMNS).eq("purchased_on", day).is("voided_at", null).order("created_at", { ascending: false }).order("id").range(a, b),
  );
  return rows.map(toPurchase);
}

/** What each farmer is owed (negative: the farmer owes), only where it is not zero. */
export async function listDues(): Promise<Record<string, number>> {
  const supabase = await db();
  const rows = await readAll<{ farmer_id: string; due: number | string }>((a, b) =>
    supabase.from("cf_farmer_balances").select("farmer_id, due").neq("due", 0).order("farmer_id").range(a, b),
  );
  return Object.fromEntries(rows.map((r) => [r.farmer_id, toNumber(r.due)]));
}

export type MoneyOutDTO = { day: string; farmerNo: number; farmer: string; kind: "advance" | "payment"; amount: number; method: string; note: string; by: string | null };

/** Every loan and payment of these days (both included), oldest first, without what was voided. */
export async function exportMoney(from: string, to: string): Promise<MoneyOutDTO[]> {
  const supabase = await db();
  type Row = { paid_on: string; kind: MoneyOutDTO["kind"]; amount: number | string; method: string; note: string | null; created_by: string; cf_farmers: { name: string; farmer_no: number } };
  const [rows, people] = await Promise.all([
    readAll<Row>(
      (a, b) => supabase.from("cf_advances").select("paid_on, kind, amount, method, note, created_by, cf_farmers(name, farmer_no)").gte("paid_on", from).lte("paid_on", to).is("voided_at", null).order("paid_on").order("created_at").order("id").range(a, b),
      EXPORT_LIMIT,
    ),
    supabase.from("profiles").select("user_id, full_name"),
  ]);
  // read-ok: only the names beside the figures; a line without one stays right.
  const names = new Map((people.data ?? []).map((p) => [p.user_id, p.full_name]));
  return rows.map((r) => ({ day: r.paid_on, farmerNo: r.cf_farmers.farmer_no, farmer: r.cf_farmers.name, kind: r.kind, amount: toNumber(r.amount), method: r.method, note: r.note ?? "", by: names.get(r.created_by) ?? null }));
}

export type DayMoneyDTO = { id: string; farmerId: string; farmer: string; kind: "advance" | "payment"; amount: number; method: string };

/** Money given to farmers on this day, newest first, without what was voided. */
export async function dayMoney(day: string): Promise<DayMoneyDTO[]> {
  const supabase = await db();
  type Row = { id: string; farmer_id: string; kind: DayMoneyDTO["kind"]; amount: number | string; method: string; cf_farmers: { name: string } };
  const rows = await readAll<Row>((a, b) =>
    supabase.from("cf_advances").select("id, farmer_id, kind, amount, method, cf_farmers(name)").eq("paid_on", day).is("voided_at", null).order("created_at", { ascending: false }).order("id").range(a, b),
  );
  return rows.map((r) => ({ id: r.id, farmerId: r.farmer_id, farmer: r.cf_farmers.name, kind: r.kind, amount: toNumber(r.amount), method: r.method }));
}

export async function getReceipt(id: string): Promise<ReceiptDTO | null> {
  const supabase = await db();
  const { data, error } = await supabase.from("cf_purchases").select(PURCHASE_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("load receipt");
  if (!data) return null;
  const row = data as unknown as PurchaseRow;
  const [{ data: bal, error: balError }, { data: more, error: moreError }] = await Promise.all([
    supabase.from("cf_farmer_balances").select("due").eq("farmer_id", row.farmer_id).maybeSingle(),
    supabase.from("cf_purchases").select("voided_at, cf_farmers(phone)").eq("id", id).maybeSingle(),
  ]);
  if (balError || moreError) throw new Error("load receipt balance");
  return { ...toPurchase(row), day: row.purchased_on, moisture: row.moisture_note, due: toNumber(bal?.due), phone: more?.cf_farmers?.phone ?? null, voided: (more?.voided_at ?? null) !== null };
}

export type SlipDTO = { id: string; farmerId: string; farmer: string; farmerNo: number; day: string; kind: "advance" | "payment"; amount: number; method: string; note: string | null; voided: boolean; due: number; phone: string | null };

/** Money given once, for the farmer's slip, with what is due now. */
export async function getSlip(id: string): Promise<SlipDTO | null> {
  const supabase = await db();
  const { data, error } = await supabase.from("cf_advances").select("id, farmer_id, kind, amount, method, note, paid_on, voided_at, cf_farmers(name, farmer_no, phone)").eq("id", id).maybeSingle();
  if (error) throw new Error("load slip");
  if (!data) return null;
  const row = data as unknown as { id: string; farmer_id: string; kind: SlipDTO["kind"]; amount: number; method: string; note: string | null; paid_on: string; voided_at: string | null; cf_farmers: { name: string; farmer_no: number; phone: string | null } };
  const { data: bal, error: balError } = await supabase.from("cf_farmer_balances").select("due").eq("farmer_id", row.farmer_id).maybeSingle();
  if (balError) throw new Error("load slip balance");
  return {
    id: row.id, farmerId: row.farmer_id, farmer: row.cf_farmers.name, farmerNo: row.cf_farmers.farmer_no, day: row.paid_on, kind: row.kind,
    amount: toNumber(row.amount), method: row.method, note: row.note, voided: row.voided_at !== null, due: toNumber(bal?.due), phone: row.cf_farmers.phone ?? null,
  };
}

export async function stockByGrade(): Promise<StockDTO[]> {
  const supabase = await db();
  const { data, error } = await supabase.from("cf_stock_by_grade").select("grade_id, code, name, kg_on_hand, cost_on_hand, kg_dispatched, active").order("code");
  if (error) throw new Error("load stock");
  return (data as { grade_id: string; code: string; name: string; kg_on_hand: number; cost_on_hand: number; kg_dispatched: number; active: boolean }[])
    .filter((r) => r.active || toNumber(r.kg_on_hand) > 0)
    .map((r) => ({ gradeId: r.grade_id, code: r.code, name: r.name, kgOnHand: toNumber(r.kg_on_hand), costOnHand: toNumber(r.cost_on_hand), kgDispatched: toNumber(r.kg_dispatched) }));
}

/** Every lot, newest first: the margin of all sold lots is added up from this. */
export async function listLots(): Promise<LotDTO[]> {
  const supabase = await db();
  type Row = { lot_id: string; code: string; grade_name: string; status: LotDTO["status"]; opened_on: string; dispatched_to: string | null; kg: number; amount: number; purchases: number; sold_kg: number | null; sold_amount: number | null; sold_price_per_kg: number | null; margin: number | null };
  const rows = await readAll<Row>((a, b) =>
    supabase.from("cf_lot_totals").select("lot_id, code, grade_name, status, opened_on, dispatched_to, kg, amount, purchases, sold_kg, sold_amount, sold_price_per_kg, margin").order("opened_on", { ascending: false }).order("lot_id").range(a, b),
  );
  return rows.map((l) => ({
    id: l.lot_id, code: l.code, grade: l.grade_name, status: l.status, openedOn: l.opened_on, dispatchedTo: l.dispatched_to, kg: toNumber(l.kg), amount: toNumber(l.amount), purchases: toNumber(l.purchases),
    sale: l.sold_kg == null ? null : { kg: toNumber(l.sold_kg), amount: toNumber(l.sold_amount), pricePerKg: toNumber(l.sold_price_per_kg), margin: toNumber(l.margin) },
  }));
}

export type LotPageDTO = { id: string; code: string; grade: string; status: LotDTO["status"]; dispatchedTo: string | null; origin: LotOrigin };

/** One lot with the farmers behind it; cancelled weighings are left out. */
export async function getLot(id: string): Promise<LotPageDTO | null> {
  const supabase = await db();
  const { data: lot, error } = await supabase.from("cf_lot_totals").select("lot_id, code, grade_name, status, dispatched_to").eq("lot_id", id).maybeSingle();
  if (error) throw new Error("load lot");
  if (!lot) return null;
  type Row = { farmer_id: string; kg: number | string; purchased_on: string; cf_farmers: { name: string; farmer_no: number; kebele: string } };
  const rows = await readAll<Row>(
    (a, b) => supabase.from("cf_purchases").select("farmer_id, kg, purchased_on, cf_farmers(name, farmer_no, kebele)").eq("lot_id", id).is("voided_at", null).order("purchased_on").order("id").range(a, b),
    EXPORT_LIMIT,
  );
  return {
    id, code: lot.code ?? "", grade: lot.grade_name ?? "", status: lot.status as LotDTO["status"], dispatchedTo: lot.dispatched_to,
    origin: lotOrigin(rows.map((r) => ({ farmerId: r.farmer_id, farmerNo: r.cf_farmers.farmer_no, farmer: r.cf_farmers.name, kebele: r.cf_farmers.kebele, kg: toNumber(r.kg), day: r.purchased_on }))),
  };
}

export type PeriodReportDTO = { grades: DailyGradeDTO[]; advanced: number; paid: number };

export async function periodReport(from: string, to: string): Promise<PeriodReportDTO> {
  const supabase = await db();
  const [grades, money] = await Promise.all([
    supabase.rpc("cf_period_by_grade", { p_from: from, p_to: to }),
    supabase.rpc("cf_period_money", { p_from: from, p_to: to }).single(),
  ]);
  if (grades.error || money.error) throw new Error("load report");
  const m = money.data as { advanced: number; paid: number };
  return {
    grades: (grades.data as { grade_id: string; code: string; name: string; purchases: number; farmers: number; kg: number; amount: number; avg_price: number }[]).map((r) => ({
      gradeId: r.grade_id, code: r.code, name: r.name, purchases: toNumber(r.purchases), farmers: toNumber(r.farmers), kg: toNumber(r.kg), amount: toNumber(r.amount), avgPrice: toNumber(r.avg_price),
    })),
    advanced: toNumber(m.advanced),
    paid: toNumber(m.paid),
  };
}

/** The period per clerk (weighings, money given) and per kebele, from every row that was not voided (at most 20,000 of each). */
export async function periodBreakdown(from: string, to: string): Promise<{ clerks: ClerkLine[]; kebeles: KebeleLine[] }> {
  const supabase = await db();
  const [purchases, money] = await Promise.all([
    readAll<PeriodPurchase>((a, b) =>
      supabase.from("cf_purchases").select("farmer_id, created_by, kg, amount").gte("purchased_on", from).lte("purchased_on", to).is("voided_at", null).order("id").range(a, b),
    ),
    readAll<MoneyRow>((a, b) =>
      supabase.from("cf_advances").select("farmer_id, created_by, kind, amount").gte("paid_on", from).lte("paid_on", to).is("voided_at", null).order("id").range(a, b),
    ),
  ]);
  if (purchases.length === 0 && money.length === 0) return { clerks: [], kebeles: [] };
  const [people, farmers, noCoffee] = await Promise.all([
    supabase.from("profiles").select("user_id, full_name").limit(200),
    readAll<{ id: string; kebele: string }>((a, b) => supabase.from("cf_farmers").select("id, kebele").order("id").range(a, b)),
    money.some((m) => m.kind === "advance")
      ? readAll<{ farmer_id: string }>((a, b) => supabase.from("cf_farmer_balances").select("farmer_id").eq("kg", 0).order("farmer_id").range(a, b))
      : [],
  ]);
  if (people.error) throw new Error("load clerks");
  return {
    clerks: byClerk(purchases, money, people.data, new Set(noCoffee.map((r) => r.farmer_id))),
    kebeles: byKebele(purchases, money, new Map(farmers.map((f) => [f.id, f.kebele]))),
  };
}

export type ExportRowDTO = { day: string; farmerNo: number; farmer: string; kebele: string; grade: string; lot: string; kg: number; price: number; amount: number; moisture: string };

const EXPORT_LIMIT = 50_000;

export async function exportPurchases(from: string, to: string): Promise<ExportRowDTO[]> {
  const supabase = await db();
  type Row = { purchased_on: string; kg: number; price_per_kg: number; amount: number; moisture_note: string | null; cf_farmers: { farmer_no: number; name: string; kebele: string }; cf_grades: { name: string }; cf_lots: { code: string } };
  const rows = await readAll<Row>(
    (a, b) =>
      supabase
        .from("cf_purchases")
        .select("purchased_on, kg, price_per_kg, amount, moisture_note, cf_farmers(farmer_no, name, kebele), cf_grades(name), cf_lots(code)")
        .gte("purchased_on", from).lte("purchased_on", to).is("voided_at", null)
        .order("purchased_on").order("created_at").order("id").range(a, b),
    EXPORT_LIMIT,
  );
  return rows.map((r) => ({
    day: r.purchased_on, farmerNo: r.cf_farmers.farmer_no, farmer: r.cf_farmers.name, kebele: r.cf_farmers.kebele, grade: r.cf_grades.name, lot: r.cf_lots.code,
    kg: toNumber(r.kg), price: toNumber(r.price_per_kg), amount: toNumber(r.amount), moisture: r.moisture_note ?? "",
  }));
}

type Fns = Database["public"]["Functions"];

/** `name` is checked against the database's functions; arguments stay loose because SQL nulls are typed as optional. */
async function rpc<T>(name: keyof Fns, args: Record<string, unknown>): Promise<Result<T>> {
  const supabase = await db();
  const { data, error, status } = await supabase.rpc(name, args as never);
  return error ? { ok: false, error: rpcErrorKey(error.message, status) } : { ok: true, data: data as T };
}

/** For what is recorded on a farmer who was chosen from the list. */
async function forFarmer<T>(result: Promise<Result<T>>): Promise<Result<T>> {
  const r = await result;
  return r.ok ? r : { ok: false, error: chosenFarmerError(r.error) };
}

export const addFarmer = (i: { name: string; kebele: string; phone: string }) =>
  rpc<string>("cf_add_farmer", { p_name: i.name, p_kebele: i.kebele, p_phone: i.phone || null });

export const updateFarmer = (i: { farmer: string; name: string; kebele: string; phone: string; active: boolean }) =>
  rpc<void>("cf_update_farmer", { p_farmer: i.farmer, p_name: i.name, p_kebele: i.kebele, p_phone: i.phone || null, p_active: i.active });

export const recordPurchase = (i: { farmer: string; grade: string; kg: number; price: number; moisture: string; day: string; clientRef: string; point?: string }) =>
  forFarmer(rpc<string>("cf_record_purchase_at", {
    p_farmer: i.farmer, p_grade: i.grade, p_kg: i.kg, p_price: i.price, p_moisture: i.moisture || null, p_day: i.day || null, p_client_ref: i.clientRef || null, p_point: i.point || null,
  }));

export type PointDTO = { id: string; name: string; active: boolean };

/** The places this business weighs at, open ones first. */
export async function listPoints(onlyActive = false): Promise<PointDTO[]> {
  const supabase = await db();
  let query = supabase.from("cf_points").select("id, name, active").order("active", { ascending: false }).order("name");
  if (onlyActive) query = query.eq("active", true);
  const { data, error } = await query;
  if (error) throw new Error("load points");
  return data;
}

export async function addPoint(name: string): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("cf_points").insert({ name });
  if (error) return error.code === "23505" ? { ok: false, error: "point_exists" } : failure(error.message);
  return { ok: true, data: undefined };
}

export async function updatePoint(i: { point: string; name: string; active: boolean }): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("cf_points").update({ name: i.name, active: i.active }).eq("id", i.point);
  if (error) return error.code === "23505" ? { ok: false, error: "point_exists" } : failure(error.message);
  return { ok: true, data: undefined };
}

export type PointPeriodDTO = { pointId: string | null; name: string | null; purchases: number; farmers: number; kg: number; amount: number; avgPrice: number };

/** Weighings of a period per place; those without a place come last with no name. */
export async function periodByPoint(from: string, to: string): Promise<PointPeriodDTO[]> {
  const supabase = await db();
  const { data, error } = await supabase.rpc("cf_period_by_point", { p_from: from, p_to: to });
  if (error) throw new Error("load points report");
  return (data as { point_id: string | null; name: string | null; purchases: number; farmers: number; kg: number; amount: number; avg_price: number }[]).map((p) => ({
    pointId: p.point_id, name: p.name, purchases: toNumber(p.purchases), farmers: toNumber(p.farmers), kg: toNumber(p.kg), amount: toNumber(p.amount), avgPrice: toNumber(p.avg_price),
  }));
}

/** The business's usual season and quiet days, or the defaults while it has not set its own. */
export async function getSeasonRules(): Promise<SeasonRules> {
  const supabase = await db();
  const { data, error } = await supabase.from("cf_settings").select("season_from_month, season_from_day, season_to_month, season_to_day, quiet_days").maybeSingle();
  if (error) throw new Error("load settings");
  if (!data) return DEFAULT_RULES;
  return { fromMonth: data.season_from_month, fromDay: data.season_from_day, toMonth: data.season_to_month, toDay: data.season_to_day, quietDays: data.quiet_days };
}

export async function saveSeasonRules(tenantId: string, r: SeasonRules): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("cf_settings").upsert({
    tenant_id: tenantId, season_from_month: r.fromMonth, season_from_day: r.fromDay, season_to_month: r.toMonth, season_to_day: r.toDay, quiet_days: r.quietDays, updated_at: new Date().toISOString(),
  });
  return error ? failure(error.message) : { ok: true, data: undefined };
}

export const recordAdvance = (i: { farmer: string; kind: string; amount: number; method: string; note: string; day: string; clientRef: string }) =>
  forFarmer(rpc<string>("cf_record_advance", { p_farmer: i.farmer, p_kind: i.kind, p_amount: i.amount, p_method: i.method, p_note: i.note || null, p_day: i.day || null, p_client_ref: i.clientRef || null }));

export const voidPurchase = (id: string, reason: string) => rpc<void>("cf_void_purchase", { p_purchase: id, p_reason: reason });
export const voidAdvance = (id: string, reason: string) => rpc<void>("cf_void_advance", { p_advance: id, p_reason: reason });
export const closeLot = (lot: string) => rpc<void>("cf_close_lot", { p_lot: lot });
export const dispatchLot = (lot: string, to: string) => rpc<void>("cf_dispatch_lot", { p_lot: lot, p_to: to });

export const issueCard = (farmer: string) => rpc<unknown>("cf_issue_card", { p_farmer: farmer });
export const prepareCards = (kebele: string) => rpc<unknown>("cf_prepare_cards", { p_kebele: kebele || null });
export const recordLotSale = (i: { lot: string; kg: number; amount: number }) =>
  rpc<void>("cf_record_lot_sale", { p_lot: i.lot, p_kg: i.kg, p_amount: i.amount });

export async function addGrade(i: { code: string; name: string; price: number }): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("cf_grades").insert({ code: i.code, name: i.name, default_price: i.price });
  if (error) return error.code === "23505" ? { ok: false, error: "grade_exists" } : failure(error.message);
  return { ok: true, data: undefined };
}

export async function updateGrade(i: { grade: string; name: string; price: number; active: boolean }): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("cf_grades").update({ name: i.name, default_price: i.price, active: i.active }).eq("id", i.grade);
  return error ? failure(error.message) : { ok: true, data: undefined };
}

export type SeasonDTO = { id: string; name: string; startsOn: string; endsOn: string; bonus: number; ceiling: number; opensOn: string };
export type SeasonInput = Omit<SeasonDTO, "id">;
export type SeasonLetterDTO = {
  farmerId: string; farmerNo: number; name: string; kebele: string;
  kg: number; bought: number; bonus: number; ceiling: number; owes: number; available: number;
};

type SeasonRow = { id: string; name: string; starts_on: string; ends_on: string; bonus_per_kg: number; ceiling_per_kg: number; opens_on: string };
const toSeason = (s: SeasonRow): SeasonDTO => ({
  id: s.id, name: s.name, startsOn: s.starts_on, endsOn: s.ends_on,
  bonus: toNumber(s.bonus_per_kg), ceiling: toNumber(s.ceiling_per_kg), opensOn: s.opens_on,
});
const seasonColumns = (i: SeasonInput) => ({
  name: i.name, starts_on: i.startsOn, ends_on: i.endsOn, bonus_per_kg: i.bonus, ceiling_per_kg: i.ceiling, opens_on: i.opensOn,
});

/** Newest season first. */
export async function listSeasons(): Promise<SeasonDTO[]> {
  const supabase = await db();
  const { data, error } = await supabase
    .from("cf_seasons")
    .select("id, name, starts_on, ends_on, bonus_per_kg, ceiling_per_kg, opens_on")
    .order("starts_on", { ascending: false });
  if (error) throw new Error("load seasons");
  return (data as SeasonRow[]).map(toSeason);
}

export async function addSeason(i: SeasonInput): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("cf_seasons").insert(seasonColumns(i));
  if (error) return error.code === "23505" ? { ok: false, error: "season_exists" } : failure(error.message);
  return { ok: true, data: undefined };
}

export async function updateSeason(i: SeasonInput & { season: string }): Promise<Result> {
  const supabase = await db();
  const { error } = await supabase.from("cf_seasons").update(seasonColumns(i)).eq("id", i.season);
  if (error) return error.code === "23505" ? { ok: false, error: "season_exists" } : failure(error.message);
  return { ok: true, data: undefined };
}

/** One letter per active farmer, or only `farmer`'s letter. */
export async function getSeasonLetters(season: string, farmer?: string): Promise<SeasonLetterDTO[]> {
  const supabase = await db();
  const rows = await readAll<Record<string, unknown>>((a, b) => supabase.rpc("cf_season_letters", { p_season: season, p_farmer: farmer }).order("farmer_no").range(a, b));
  return rows.map((r) => ({
    farmerId: String(r.farmer_id), farmerNo: Number(r.farmer_no), name: String(r.name), kebele: String(r.kebele),
    kg: toNumber(r.kg), bought: toNumber(r.bought), bonus: toNumber(r.bonus), ceiling: toNumber(r.ceiling),
    owes: toNumber(r.owes), available: toNumber(r.available),
  }));
}

/** Rows of one query, read in pages: the API returns at most 1000 rows at a time. */
export async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>, cap = 20_000): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error("load rows");
    const chunk = (data ?? []) as T[];
    rows.push(...chunk);
    if (chunk.length < 1000) break;
  }
  return rows;
}

/**
 * Advance risk board (owner and manager): farmers whose advance is not yet covered by
 * coffee, from the same balance the statement uses, with this season's deliveries.
 */
export async function getAdvanceRisk(today: string): Promise<RiskBoard & { window: SeasonWindow; quietDays: number }> {
  const supabase = await db();
  const [seasons, rules] = await Promise.all([listSeasons(), getSeasonRules()]);
  const opened = seasons.map((s) => s.opensOn).filter((d) => d <= today).sort().at(-1) ?? null;
  const window = seasonWindow(today, opened, rules);

  type BalanceRow = { farmer_id: string; due: number | string };
  type PurchaseRow = { farmer_id: string; purchased_on: string; kg: number | string; amount: number | string };
  type AdvanceRow = { farmer_id: string; paid_on: string };
  const [balances, farmers] = await Promise.all([
    readAll<BalanceRow>((a, b) => supabase.from("cf_farmer_balances").select("farmer_id, due").lt("due", 0).order("farmer_id").range(a, b)),
    readAll<FarmerRow>((a, b) => supabase.from("cf_farmers").select(FARMER_COLUMNS).order("id").range(a, b)),
  ]);
  if (balances.length === 0) return { rows: [], shareRemaining: null, outstanding: 0, underwaterAmount: 0, underwaterFarmers: 0, window, quietDays: rules.quietDays };
  const owing = new Set(balances.map((b) => b.farmer_id));
  const last = lastSeasonWindow(window, rules);
  const purchasesBetween = (from: string, to: string) =>
    readAll<PurchaseRow>((a, b) =>
      supabase
        .from("cf_purchases")
        .select("farmer_id, purchased_on, kg, amount")
        .is("voided_at", null)
        .gte("purchased_on", from)
        .lte("purchased_on", to)
        .order("id")
        .range(a, b),
    );
  const [purchases, lastSeason, advances] = await Promise.all([
    purchasesBetween(window.from, window.to),
    window.inSeason ? purchasesBetween(last.from, last.to) : Promise.resolve([] as PurchaseRow[]),
    readAll<AdvanceRow>((a, b) =>
      supabase
        .from("cf_advances")
        .select("farmer_id, paid_on")
        .eq("kind", "advance")
        .is("voided_at", null)
        .gte("paid_on", addDays(window.from, -400))
        .order("id")
        .range(a, b),
    ),
  ]);
  const byId = new Map(farmers.map((f) => [f.id, f]));
  const board = advanceRisk({
    farmers: balances.flatMap((b) => {
      const f = byId.get(b.farmer_id);
      return f ? [{ id: f.id, no: f.farmer_no, name: f.name, kebele: f.kebele, due: toNumber(b.due) }] : [];
    }),
    purchases: purchases.map((p) => ({ farmerId: p.farmer_id, day: p.purchased_on, kg: toNumber(p.kg), amount: toNumber(p.amount) })),
    advances: advances.filter((a) => owing.has(a.farmer_id)).map((a) => ({ farmerId: a.farmer_id, day: a.paid_on })),
    today,
    window,
    stallDays: rules.quietDays,
    lastSeason: lastSeason.map((p) => ({ farmerId: p.farmer_id, day: p.purchased_on, kg: toNumber(p.kg), amount: toNumber(p.amount) })),
  });
  return { ...board, window, quietDays: rules.quietDays };
}

/** Name, kebele and phone of every farmer in the book, to skip people already there on import. */
export async function listKnownFarmers(): Promise<KnownFarmer[]> {
  const supabase = await db();
  const rows = await readAll<Pick<FarmerRow, "name" | "kebele" | "phone">>((a, b) =>
    supabase.from("cf_farmers").select("name, kebele, phone").order("id").range(a, b),
  );
  return rows.map((r) => ({ name: r.name, kebele: r.kebele, phone: r.phone }));
}

/** Adds imported farmers through the same RPC as the form, five at a time; returns how many went in. */
export async function importFarmers(rows: ImportRow[]): Promise<{ added: number; failed: number }> {
  let added = 0;
  let failed = 0;
  for (let i = 0; i < rows.length; i += 5) {
    const results = await Promise.all(
      rows.slice(i, i + 5).map((r) => rpc<string>("cf_add_farmer", { p_name: r.name, p_kebele: r.kebele, p_phone: r.phone })),
    );
    for (const r of results) {
      if (r.ok) added++;
      else failed++;
    }
  }
  return { added, failed };
}
