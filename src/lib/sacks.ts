import { typedNumber } from "@/lib/galmee/typed-number";

/** Coffee brought in several sacks: each is weighed with its sack, and the empty sack is taken off every time. */

/** A weight as typed at the scale. Null when it is not a weight, or when "1,250" could be a kilo and a bit or a ton. */
export function weightOf(typed: string): number | null {
  const kg = typedNumber(typed, 3);
  return kg !== null && kg < 100_000 && !(typed.includes(",") && kg >= 1000) ? kg : null;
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

/** Percent taken off for damp coffee, stones or leaves. Empty is nothing; null when it is not a percentage a buyer would take off. */
export function percentOf(typed: string): number | null {
  const s = typed.trim().replace(",", ".").replace(/\s*%$/, "");
  if (s === "") return 0;
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(s) || Number(s) > 50) return null;
  return Number(s);
}

/** The kilos that are paid: the weight without the sacks, less the percentage. */
export function paidKg(net: number, percent: number): number {
  return round((Math.round(net * 100) * (100 - percent)) / 10_000);
}

export const NOTE_MAX = 120;
/** The note kept with the weighing says what was taken off, so the farmer reads it on the receipt: "damp · 102 kg − 2%". */
export function noteWithPercent(note: string, net: number, percent: number): string {
  const typed = note.trim();
  if (percent <= 0) return typed.slice(0, NOTE_MAX);
  const off = `${net} kg − ${percent}%`;
  return typed ? `${typed.slice(0, NOTE_MAX - off.length - 3)} · ${off}` : off;
}
