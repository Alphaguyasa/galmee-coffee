import { CARD_CODE, parseFarmerCardNumber } from "@/lib/galmee/farmer-card";
import { phoneSearch } from "@/lib/phone";

export type ScanFarmer = { id: string; no: number; name: string; kebele: string; phone: string | null; cardCode?: string | null };

/** What the server says about a card: its farmer with what is due (negative: the farmer owes), or no such card. */
export type CardReply = { ok: true; card: { farmer: ScanFarmer; due: number } | null } | { ok: false; error: string };

export type ScanResult =
  | { kind: "found"; farmer: ScanFarmer; due: number | null }
  | { kind: "not_card" | "unknown" | "offline_unknown" | "failed" };

/** On a slow network the clerk is not kept waiting: after this long the farmer kept on the phone is used. */
export const LOOKUP_TIMEOUT_MS = 4000;

/**
 * Finds the farmer of a scanned card. The server decides when it can be reached, so a replaced card stops
 * working at once; without an answer (no network, slow network, an error) the farmer list on the phone is
 * used, and then the amount due is not known.
 */
export async function resolveScan(
  raw: string,
  { cached, online, lookup, timeoutMs = LOOKUP_TIMEOUT_MS }: {
    cached: readonly ScanFarmer[];
    online: boolean;
    lookup: (code: string) => Promise<CardReply>;
    timeoutMs?: number;
  },
): Promise<ScanResult> {
  const code = raw.trim().toLowerCase();
  if (!CARD_CODE.test(code)) return { kind: "not_card" };
  const known = cached.find((f) => f.cardCode === code);
  const fallback = (kind: "offline_unknown" | "failed"): ScanResult => (known ? { kind: "found", farmer: known, due: null } : { kind });
  if (!online) return fallback("offline_unknown");

  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"late">((resolve) => { timer = setTimeout(() => resolve("late"), timeoutMs); });
  try {
    // With no copy on the phone there is nothing to fall back to, so the answer is waited for.
    const reply = await (known ? Promise.race([lookup(code), late]) : lookup(code));
    if (reply === "late") return fallback("failed");
    if (!reply.ok) return fallback("failed");
    if (!reply.card) return { kind: "unknown" };
    return { kind: "found", farmer: { ...known, ...reply.card.farmer }, due: reply.card.due };
  } catch {
    return fallback("offline_unknown");
  } finally {
    clearTimeout(timer);
  }
}

/** Farmers matching typed text. A farmer number ("42", "F-0042") puts that farmer first. */
export function matchFarmers<F extends ScanFarmer>(farmers: readonly F[], query: string, max: number): F[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const no = parseFarmerCardNumber(q);
  const byNumber = no === null ? [] : farmers.filter((f) => f.no === no);
  // However the number is written: 0911..., +251 911...
  const phone = phoneSearch(q) ?? q;
  const byText = farmers.filter((f) => f.no !== no && (f.name.toLowerCase().includes(q) || f.kebele.toLowerCase().includes(q) || f.phone?.includes(phone)));
  return [...byNumber, ...byText].slice(0, max);
}
