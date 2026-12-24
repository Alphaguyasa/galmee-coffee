import { z } from "zod";
import { plainTyped } from "@/lib/galmee/typed-number";

/** Numbers as people type them: "1,250.50" and "12,5". */
const typed = <T extends z.ZodType>(number: T) => z.preprocess(plainTyped, number);

export const MIN_PASSWORD = 10;

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().max(128),
});

export const signupSchema = credentialsSchema.extend({
  password: z.string().min(MIN_PASSWORD).max(128),
});

// Ethiopian mobile/landline: 09xxxxxxxx, 07xxxxxxxx or +2519xxxxxxxx; spaces and dashes allowed.
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(\+251|0)[1-9]\d{8}$/));

export const onboardingSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  fullName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
});

export function formToObject(formData: FormData, keys: readonly string[]) {
  return Object.fromEntries(keys.map((k) => [k, formData.get(k) ?? ""]));
}

const uuid = z.string().uuid();
const optional = (max: number) => z.string().trim().max(max).optional().default("");
const optionalPhone = z.union([z.literal(""), phoneSchema]);
const price = typed(z.coerce.number().positive().max(100_000));
export const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const METHODS = ["cash", "telebirr", "cbe_birr", "bank"] as const;
export const ADVANCE_KINDS = ["advance", "payment"] as const;
const clientRef = z.union([z.literal(""), uuid]).optional().default("");

export const farmerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  kebele: z.string().trim().min(2).max(80),
  phone: optionalPhone,
});
export const farmerUpdateSchema = farmerSchema.extend({ farmer: uuid, active: z.enum(["true", "false"]) });
export const gradeSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/),
  name: z.string().trim().min(2).max(60),
  price,
});
export const gradeUpdateSchema = z.object({ grade: uuid, name: z.string().trim().min(2).max(60), price, active: z.enum(["true", "false"]) });
export const purchaseSchema = z.object({
  farmer: uuid,
  grade: uuid,
  kg: typed(z.coerce.number().positive().max(100_000)),
  price,
  moisture: optional(120),
  day: z.union([z.literal(""), daySchema]).optional().default(""),
  clientRef,
  point: z.union([z.literal(""), uuid]).optional().default(""),
});
const pointName = z.string().trim().min(2).max(60);
/** A place the business weighs at. */
export const pointSchema = z.object({ name: pointName });
export const pointUpdateSchema = z.object({ point: uuid, name: pointName, active: z.enum(["true", "false"]) });
const ethMonth = z.coerce.number().int().min(1).max(12);
const ethDayOfMonth = z.coerce.number().int().min(1).max(30);
/** The usual buying season inside one Ethiopian year, and the quiet days. The database checks the same limits. */
export const seasonRulesSchema = z
  .object({ fromMonth: ethMonth, fromDay: ethDayOfMonth, toMonth: ethMonth, toDay: ethDayOfMonth, quietDays: z.coerce.number().int().min(3).max(60) })
  .refine((r) => r.toMonth * 30 + r.toDay > r.fromMonth * 30 + r.fromDay, { message: "bad_season_rules", path: ["toDay"] });
export const SEASON_RULE_KEYS = ["fromMonth", "fromDay", "toMonth", "toDay", "quietDays"] as const;
export const advanceSchema = z.object({
  farmer: uuid,
  kind: z.enum(ADVANCE_KINDS),
  amount: typed(z.coerce.number().positive().max(100_000_000)),
  method: z.enum(METHODS),
  note: optional(300),
  /** Empty: today. Money kept on a phone carries the day it was given. */
  day: z.union([z.literal(""), daySchema]).optional().default(""),
  clientRef,
});
export const payDaySchema = z.object({
  method: z.enum(METHODS),
  rows: z.array(z.object({ farmer: uuid, amount: z.number().positive().max(100_000_000), clientRef: uuid })).min(1).max(20),
});
export const CASH_KINDS = ["given", "returned"] as const;
export const cashSchema = z.object({
  user: uuid,
  kind: z.enum(CASH_KINDS),
  amount: typed(z.coerce.number().positive().max(100_000_000)),
  note: optional(300),
  clientRef: uuid,
});
export const voidCashSchema = z.object({ id: uuid, reason: z.string().trim().min(2).max(300) });
export const voidSchema = z.object({
  id: uuid,
  farmer: uuid,
  entry: z.enum(["purchase", "advance", "payment", "bonus"]),
  reason: z.string().trim().min(2).max(300),
});
export const lotSchema = z.object({ lot: uuid });
export const dispatchSchema = z.object({ lot: uuid, to: z.string().trim().min(2).max(120) });
const typedNumber = (max: number) => z.string().transform((v) => Number(plainTyped(v))).pipe(z.number().positive().max(max));
/** What the buyer weighed and paid for a lot that was sent out. */
export const lotSaleSchema = z.object({ lot: uuid, kg: typedNumber(1_000_000), amount: typedNumber(1_000_000_000) });
/** `place` is read by `readPlace`; `accuracy` is what the phone said about it. */
export const plotSchema = z.object({
  farmer: uuid,
  place: z.string().trim().max(60),
  hectares: z.union([z.literal("").transform(() => null), typed(z.coerce.number().positive().max(1000))]),
  name: z.string().trim().max(60),
  accuracy: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(0).max(100_000)]),
  clientRef: uuid,
});
export const keptPlotSchema = z.object({ farmer: uuid, lat: z.number(), lng: z.number(), hectares: z.number().positive().max(1000).nullable(), name: z.string().trim().max(60), accuracy: z.number().int().min(0).max(100_000).nullable(), clientRef: uuid });
export const removePlotSchema = z.object({ farmer: uuid, plot: uuid });
/** A lot weighed again; an empty floor is an answer too. */
export const lotCountSchema = z.object({ lot: uuid, kg: typed(z.coerce.number().min(0).max(1_000_000)), note: z.string().trim().max(200), clientRef: uuid });
export const cardSchema = z.object({ farmer: uuid });
export const prepareCardsSchema = z.object({ kebele: z.string().trim().max(80) });
export const idSchema = uuid;

const perKg = typed(z.coerce.number().min(0).max(100_000));
/** A buying season: last season's dates, the bonus and advance ceiling per kg, and the day buying opens again. */
export const seasonSchema = z
  .object({
    name: z.string().trim().min(2).max(40),
    startsOn: daySchema,
    endsOn: daySchema,
    bonus: perKg,
    ceiling: perKg,
    opensOn: daySchema,
  })
  .refine((s) => s.endsOn >= s.startsOn, { message: "bad_season_dates", path: ["endsOn"] })
  .refine((s) => s.opensOn > s.endsOn, { message: "bad_season_dates", path: ["opensOn"] });
export const seasonUpdateSchema = z.intersection(seasonSchema, z.object({ season: uuid }));
export const SEASON_KEYS = ["name", "startsOn", "endsOn", "bonus", "ceiling", "opensOn"] as const;
