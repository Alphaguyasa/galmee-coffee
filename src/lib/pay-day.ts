/** Paying many farmers on one day: how much cash to bring, in which notes, and who is paid. */
export const NOTES = [200, 100, 50, 10, 5, 1] as const;
export const PAY_BATCH = 10;

export type PayRow = { id: string; no: number; name: string; kebele: string; due: number };
export type NoteCount = { note: number; count: number };

export function sumBirr(amounts: readonly number[]): number {
  return amounts.reduce((n, a) => n + Math.round(a * 100), 0) / 100;
}

/** The notes that let every farmer be paid exactly, without asking anyone for change. `santim` is what is left in coins below one birr. */
export function notesFor(amounts: readonly number[]): { notes: NoteCount[]; santim: number } {
  const counts = new Map<number, number>();
  let santim = 0;
  for (const amount of amounts) {
    let left = Math.round(amount * 100);
    for (const note of NOTES) {
      const n = Math.floor(left / (note * 100));
      if (n > 0) counts.set(note, (counts.get(note) ?? 0) + n);
      left -= n * note * 100;
    }
    santim += left;
  }
  return { notes: NOTES.flatMap((note) => (counts.has(note) ? [{ note, count: counts.get(note)! }] : [])), santim };
}

/** Rows cut into groups small enough for one request each on a slow connection. */
export function batches<T>(rows: readonly T[], size = PAY_BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}
