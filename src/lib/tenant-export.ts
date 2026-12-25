import type { XlsxCell, XlsxSheet } from "@/lib/xlsx";

type Row = Record<string, unknown>;
type Table = { rows: Row[]; truncated: boolean };

export type TenantExportInput = {
  tenantName: string;
  staff: Table;
  grades: Table;
  farmers: Table;
  lots: Table;
  purchases: Table;
  advances: Table;
  seasons: Table;
  points: Table;
  /** Cash handed to the people at the scales; null while the database does not have it. */
  cash: Table | null;
  balances: Table;
  bonuses: Table;
  plots: Table;
  lotCounts: Table;
};

/** Translator for keys under `export` (sheet.*, col.*, about.*, kind.*, yes, no). */
export type ExportT = (key: string, values?: Record<string, string | number>) => string;

const text = (v: unknown): XlsxCell => (v === null || v === undefined || v === "" ? null : String(v));
const num = (v: unknown): XlsxCell => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const money = (v: unknown): XlsxCell => {
  const n = num(v);
  return typeof n === "number" ? Math.round(n * 100) / 100 : null;
};

function index(rows: Row[], key: string): Map<string, Row> {
  return new Map(rows.map((r) => [String(r[key]), r]));
}

/**
 * The owner's full export as workbook sheets: one sheet per kind of record, names looked up
 * so the file reads without the app (farmer, grade and lot beside their ids), and an "About"
 * sheet first that says when it was made and whether any sheet hit the row cap.
 */
export function tenantExportSheets(data: TenantExportInput, t: ExportT, exportedAt: string, rowCap: number): XlsxSheet[] {
  const yesNo = (v: unknown): XlsxCell => (v === null || v === undefined ? null : v ? t("yes") : t("no"));
  const farmers = index(data.farmers.rows, "id");
  const grades = index(data.grades.rows, "id");
  const lots = index(data.lots.rows, "id");
  const staff = index(data.staff.rows, "user_id");
  const points = index(data.points.rows, "id");
  const seasons = index(data.seasons.rows, "id");
  const balances = index(data.balances.rows, "farmer_id");

  const farmer = (id: unknown) => (id ? farmers.get(String(id)) : undefined);
  const grade = (id: unknown): XlsxCell => (id ? text(grades.get(String(id))?.code) : null);
  const person = (id: unknown): XlsxCell => (id ? text(staff.get(String(id))?.full_name) : null);
  const head = (...keys: string[]) => keys.map((k) => t(`col.${k}`));

  const sheets: { key: string; table: Table; rows: XlsxCell[][] }[] = [
    {
      key: "farmers",
      table: data.farmers,
      rows: [
        head("farmerNo", "name", "kebele", "phone", "due", "active", "created", "id"),
        ...data.farmers.rows.map((r) => [num(r.farmer_no), text(r.name), text(r.kebele), text(r.phone), money(balances.get(String(r.id))?.due ?? 0), yesNo(r.active), text(r.created_at), text(r.id)]),
      ],
    },
    {
      key: "purchases",
      table: data.purchases,
      rows: [
        head("day", "farmerNo", "farmer", "grade", "lot", "kg", "price", "amount", "moisture", "point", "buyer", "voidedAt", "voidReason", "created", "id", "clientRef"),
        ...data.purchases.rows.map((r) => {
          const f = farmer(r.farmer_id);
          return [
            text(r.purchased_on), num(f?.farmer_no), text(f?.name), grade(r.grade_id), text(lots.get(String(r.lot_id))?.code), num(r.kg),
            money(r.price_per_kg), money(r.amount), text(r.moisture_note), text(r.point_id ? points.get(String(r.point_id))?.name : null), person(r.created_by), text(r.voided_at), text(r.void_reason),
            text(r.created_at), text(r.id), text(r.client_ref),
          ];
        }),
      ],
    },
    {
      key: "advances",
      table: data.advances,
      rows: [
        head("day", "farmerNo", "farmer", "kind", "amount", "method", "note", "recordedBy", "voidedAt", "voidReason", "created", "id", "clientRef"),
        ...data.advances.rows.map((r) => {
          const f = farmer(r.farmer_id);
          return [
            text(r.paid_on), num(f?.farmer_no), text(f?.name), r.kind === "payment" ? t("kind.payment") : t("kind.advance"), money(r.amount),
            text(r.method), text(r.note), person(r.created_by), text(r.voided_at), text(r.void_reason), text(r.created_at), text(r.id), text(r.client_ref),
          ];
        }),
      ],
    },
    {
      key: "lots",
      table: data.lots,
      rows: [
        head("lot", "grade", "status", "openedOn", "closedAt", "dispatchedAt", "dispatchedTo", "soldKg", "soldAmount", "soldRecordedAt", "soldRecordedBy", "id"),
        ...data.lots.rows.map((r) => [
          text(r.code), grade(r.grade_id), text(r.status), text(r.opened_on), text(r.closed_at), text(r.dispatched_at), text(r.dispatched_to),
          num(r.sold_kg), money(r.sold_amount), text(r.sold_recorded_at), person(r.sold_recorded_by), text(r.id),
        ]),
      ],
    },
    {
      key: "grades",
      table: data.grades,
      rows: [
        head("code", "name", "price", "active", "created", "id"),
        ...data.grades.rows.map((r) => [text(r.code), text(r.name), money(r.default_price), yesNo(r.active), text(r.created_at), text(r.id)]),
      ],
    },
    {
      key: "seasons",
      table: data.seasons,
      rows: [
        head("name", "startsOn", "endsOn", "bonus", "ceiling", "opensOn", "id"),
        ...data.seasons.rows.map((r) => [
          text(r.name), text(r.starts_on), text(r.ends_on), money(r.bonus_per_kg), money(r.ceiling_per_kg), text(r.opens_on), text(r.id),
        ]),
      ],
    },
    {
      key: "points",
      table: data.points,
      rows: [head("name", "active", "created", "id"), ...data.points.rows.map((r) => [text(r.name), yesNo(r.active), text(r.created_at), text(r.id)])],
    },
    {
      key: "bonuses",
      table: data.bonuses,
      rows: [
        head("day", "farmerNo", "farmer", "season", "kg", "bonus", "amount", "recordedBy", "voidedAt", "voidReason", "created", "id"),
        ...data.bonuses.rows.map((r) => {
          const f = farmer(r.farmer_id);
          return [
            text(r.credited_on), num(f?.farmer_no), text(f?.name), text(seasons.get(String(r.season_id))?.name), num(r.kg), money(r.rate), money(r.amount),
            person(r.created_by), text(r.voided_at), text(r.void_reason), text(r.created_at), text(r.id),
          ];
        }),
      ],
    },
    {
      key: "plots",
      table: data.plots,
      rows: [
        head("farmerNo", "farmer", "name", "hectares", "lat", "lng", "accuracy", "recordedBy", "created", "removedAt", "id"),
        ...data.plots.rows.map((r) => {
          const f = farmer(r.farmer_id);
          return [
            num(f?.farmer_no), text(f?.name), text(r.name), num(r.hectares), num(r.lat), num(r.lng), num(r.accuracy_m), person(r.created_by), text(r.created_at), text(r.removed_at), text(r.id),
          ];
        }),
      ],
    },
    {
      key: "lotCounts",
      table: data.lotCounts,
      rows: [
        head("created", "lot", "bookKg", "weighedKg", "note", "recordedBy", "id"),
        ...data.lotCounts.rows.map((r) => [text(r.created_at), text(lots.get(String(r.lot_id))?.code), num(r.book_kg), num(r.kg), text(r.note), text(r.counted_by_name), text(r.id)]),
      ],
    },
    ...(data.cash
      ? [{
          key: "cash",
          table: data.cash,
          rows: [
            head("created", "person", "kind", "amount", "note", "recordedBy", "voidedAt", "voidReason", "id", "clientRef"),
            ...data.cash.rows.map((r) => [
              text(r.created_at), person(r.user_id), t(r.kind === "returned" ? "kind.returned" : "kind.given"), money(r.amount), text(r.note),
              person(r.created_by), text(r.voided_at), text(r.void_reason), text(r.id), text(r.client_ref),
            ]),
          ],
        }]
      : []),
  ];

  const about: XlsxCell[][] = [
    [t("about.field"), t("about.value")],
    [t("about.business"), data.tenantName],
    [t("about.exportedAt"), exportedAt],
    [t("about.dates"), t("about.datesNote")],
    [],
    [t("about.sheet"), t("about.rows")],
    ...sheets.map((s) => [t(`sheet.${s.key}`), s.rows.length - 1, s.table.truncated ? t("about.truncated", { cap: rowCap }) : null]),
  ];

  return [{ name: t("sheet.about"), rows: about }, ...sheets.map((s) => ({ name: t(`sheet.${s.key}`), rows: s.rows }))];
}
