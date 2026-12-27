const KNOWN = [
  "not_allowed", "bad_amount", "bad_kg", "bad_day", "bad_kind", "bad_phone", "bad_status", "overpayment",
  "name_required", "kebele_required", "reason_required", "buyer_required", "farmer_not_found", "grade_not_found",
  "purchase_not_found", "advance_not_found", "lot_not_found", "already_voided", "lot_dispatched", "lot_empty",
  "farmer_inactive", "rate_limited", "point_not_found", "person_not_found", "cash_not_found", "bad_place", "bad_size", "too_many_plots", "plot_not_found",
  "season_not_found", "no_bonus", "season_running", "bonus_not_found",
] as const;

export type CoffeeErrorKey = (typeof KNOWN)[number] | "grade_exists" | "season_exists" | "bad_season_dates" | "bad_season_rules" | "point_exists" | "locked" | "not_reached" | "generic";

/** Turns a database error message into a translation key; anything unknown stays generic. */
export function coffeeErrorKey(message: string | undefined): CoffeeErrorKey {
  // The business may not record right now: the subscription is not paid, or Galmee holds the account.
  if (/^(locked|paused)$/.test(message?.trim() ?? "")) return "locked";
  return KNOWN.find((code) => message?.includes(code)) ?? "generic";
}

/**
 * The same for the answer of a database function. No answer at all, a login that ran out on the way, too many requests or
 * a database that is starting up say nothing about the entry: "not_reached" means it can be sent again as it is.
 */
export function rpcErrorKey(message: string | undefined, status: number): CoffeeErrorKey {
  if (status === 0 || status === 401 || status === 408 || status === 429 || status >= 500) return "not_reached";
  return coffeeErrorKey(message);
}

/** A farmer was chosen; the database does not find one who is marked inactive. */
export function chosenFarmerError(key: string): string {
  return key === "farmer_not_found" ? "farmer_inactive" : key;
}
