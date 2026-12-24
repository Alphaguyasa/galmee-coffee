/** Settlement sheets on one print page: each is read on its own, and a cheap printer jams on a hundred. */
export const SHEETS_PER_PART = 20;

type Row = { kebele: string; kg: number; owes: number };

/** Who needs a sheet for the season: coffee came in, or a loan is still open. Everybody else would get an empty page. */
export const needsSheet = <R extends Row>(rows: readonly R[], kebele: string): R[] => rows.filter((r) => (r.kg > 0 || r.owes > 0) && (!kebele || r.kebele === kebele));

export function part<R>(rows: readonly R[], asked: string | undefined): { rows: R[]; part: number; parts: number } {
  const parts = Math.max(1, Math.ceil(rows.length / SHEETS_PER_PART));
  const n = /^\d{1,4}$/.test(asked ?? "") ? Math.min(Math.max(Number(asked), 1), parts) : 1;
  return { rows: rows.slice((n - 1) * SHEETS_PER_PART, n * SHEETS_PER_PART), part: n, parts };
}
