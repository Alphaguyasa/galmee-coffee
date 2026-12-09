/** Most farmers one import may add (a collection point's book rarely passes a few hundred). */
export const MAX_IMPORT_ROWS = 300;
/** Largest file accepted, in characters. */
export const MAX_IMPORT_CHARS = 120_000;

export type ImportRow = { line: number; name: string; kebele: string; phone: string | null };

export type ImportProblem = "name" | "kebele" | "phone" | "duplicateInFile" | "alreadyAFarmer";

export type ImportPlan = {
  rows: ImportRow[];
  problems: { line: number; problem: ImportProblem }[];
  /** True when the file had more rows than one import may add (the extra rows are not in `rows`). */
  tooMany: boolean;
  /** Which column each field came from, or -1 when missing. */
  columns: { name: number; kebele: number; phone: number };
};

/** An existing farmer, to skip people already in the book. */
export type KnownFarmer = { name: string; kebele: string; phone: string | null };

/** Splits CSV text into rows of cells (RFC 4180 quotes; comma, semicolon or tab, whichever the first line uses). */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^﻿/, "");
  const firstLine = body.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length - 1] as const);
  const delimiter = counts.reduce((best, c) => (c[1] > best[1] ? c : best), counts[0])[0];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"') {
        if (body[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && body[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const HEADERS: Record<keyof ImportPlan["columns"], readonly string[]> = {
  name: ["name", "farmer", "farmer name", "full name", "ስም", "ሙሉ ስም", "ገበሬ", "የገበሬ ስም", "አርሶ አደር", "maqaa", "maqaa guutuu", "qonnaan bulaa", "maqaa qonnaan bulaa"],
  kebele: ["kebele", "village", "area", "ቀበሌ", "መንደር", "ganda", "naannoo"],
  phone: ["phone", "phone number", "mobile", "tel", "ስልክ", "ስልክ ቁጥር", "bilbila", "lakkoofsa bilbilaa"],
};

function findColumns(header: string[]): ImportPlan["columns"] | null {
  const norm = header.map((h) => h.trim().toLowerCase().replace(/\s+/g, " "));
  const find = (names: readonly string[]) => norm.findIndex((h) => names.includes(h));
  const cols = { name: find(HEADERS.name), kebele: find(HEADERS.kebele), phone: find(HEADERS.phone) };
  return cols.name >= 0 ? cols : null;
}

/**
 * An Ethiopian number in the form the app stores (`09…`, `07…` or `+251…`), or null.
 * Spreadsheets often drop the leading 0, so 9 digits get it back.
 */
export function normalizePhone(raw: string): string | null {
  let v = raw.trim().replace(/[\s\-().]/g, "");
  if (/^251[1-9]\d{8}$/.test(v)) v = `+${v}`;
  else if (/^[1-9]\d{8}$/.test(v)) v = `0${v}`;
  return /^(\+251|0)[1-9]\d{8}$/.test(v) ? v : null;
}

/** The last 9 digits, so 0911…, +251911… and 911… count as the same number. */
const phoneKey = (phone: string) => phone.replace(/\D/g, "").slice(-9);
/** Same name in the same kebele, ignoring case and spacing. */
const personKey = (name: string, kebele: string) =>
  `${name.toLocaleLowerCase().replace(/\s+/g, " ")}|${kebele.toLocaleLowerCase().replace(/\s+/g, " ")}`;
const clean = (v: string) => v.trim().replace(/\s+/g, " ");

/**
 * Reads a farmer list exported from Excel or Google Sheets as CSV. A header row naming the
 * columns (English, Amharic or Afaan Oromo) is used when present; otherwise the columns are
 * name, kebele, phone. Every row is checked the way the add-farmer form checks it; a farmer
 * already in the book (same phone, or same name in the same kebele), or twice in the file, is skipped.
 */
export function planImport(text: string, known: readonly KnownFarmer[]): ImportPlan {
  const all = parseCsv(text.slice(0, MAX_IMPORT_CHARS));
  const header = all.length > 0 ? findColumns(all[0]) : null;
  const columns = header ?? { name: 0, kebele: 1, phone: 2 };
  const firstData = header ? 1 : 0;

  const knownPhones = new Set(known.flatMap((f) => (f.phone ? [phoneKey(f.phone)] : [])));
  const knownPeople = new Set(known.map((f) => personKey(f.name, f.kebele)));
  const filePhones = new Set<string>();
  const filePeople = new Set<string>();
  const rows: ImportRow[] = [];
  const problems: ImportPlan["problems"] = [];
  let tooMany = false;

  for (let i = firstData; i < all.length; i++) {
    const cells = all[i];
    const line = i + 1;
    const get = (col: number) => (col >= 0 ? (cells[col] ?? "") : "");

    const name = clean(get(columns.name));
    if (name.length < 2 || name.length > 120) {
      problems.push({ line, problem: "name" });
      continue;
    }
    const kebele = clean(get(columns.kebele));
    if (kebele.length < 2 || kebele.length > 80) {
      problems.push({ line, problem: "kebele" });
      continue;
    }
    const rawPhone = get(columns.phone).trim();
    const phone = rawPhone === "" ? null : normalizePhone(rawPhone);
    if (rawPhone !== "" && phone === null) {
      problems.push({ line, problem: "phone" });
      continue;
    }
    const person = personKey(name, kebele);
    if (knownPeople.has(person) || (phone && knownPhones.has(phoneKey(phone)))) {
      problems.push({ line, problem: "alreadyAFarmer" });
      continue;
    }
    if (filePeople.has(person) || (phone && filePhones.has(phoneKey(phone)))) {
      problems.push({ line, problem: "duplicateInFile" });
      continue;
    }
    if (rows.length >= MAX_IMPORT_ROWS) {
      tooMany = true;
      break;
    }
    filePeople.add(person);
    if (phone) filePhones.add(phoneKey(phone));
    rows.push({ line, name, kebele, phone });
  }
  return { rows, problems, tooMany, columns };
}
