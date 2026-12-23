/** Coffee brought in several sacks: each is weighed with its sack, and the empty sack is taken off every time. */

/** A weight as typed at the scale; a comma counts as a point. Null when it is not a weight. */
export function weightOf(typed: string): number | null {
  const s = typed.trim().replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,3})?$/.test(s)) return null;
  return Number(s);
}

const round = (n: number) => Math.round(n * 100) / 100;

/** What the farmer is paid for: all weights together without the sacks. Never below zero. */
export function netKg(gross: readonly number[], sackKg: number): number {
  return Math.max(0, round(gross.reduce((n, g) => n + g, 0) - gross.length * sackKg));
}

export type SackProblem = "weight" | "lighter";
/** A full sack weighs more than an empty one; anything else is a typing mistake. */
export function sackProblem(typed: string, sackKg: number): SackProblem | null {
  const w = weightOf(typed);
  if (w === null || w <= 0) return "weight";
  return w <= sackKg ? "lighter" : null;
}
