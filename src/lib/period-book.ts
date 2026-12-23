/** The days of a report for the accountant: coffee bought and money given to farmers side by side, then every line of both. */
import type { XlsxCell } from "@/lib/xlsx";

export type BookWeighing = { day: string; farmerNo: number; farmer: string; kebele: string; grade: string; lot: string; kg: number; price: number; amount: number; moisture: string };
export type BookMoney = { day: string; farmerNo: number; farmer: string; kind: "advance" | "payment"; amount: number; method: string; note: string; by: string | null };
export type BookLabels = {
  days: string; weighings: string; money: string; date: string; ethDate: string; count: string; kg: string; bought: string; loans: string; payments: string; given: string; total: string;
  number: string; farmer: string; kebele: string; grade: string; lot: string; price: string; amount: string; moisture: string; kind: string; method: string; note: string; by: string;
  ethDay: (day: string) => string; kindName: (kind: "advance" | "payment") => string; methodName: (key: string) => string;
};

const sum = (list: readonly number[], unit: number) => list.reduce((n, x) => n + Math.round(x * unit), 0) / unit;

export function periodBook(weighings: readonly BookWeighing[], money: readonly BookMoney[], l: BookLabels): { name: string; rows: XlsxCell[][] }[] {
  const line = (w: readonly BookWeighing[], m: readonly BookMoney[]): number[] => {
    const loans = sum(m.filter((x) => x.kind === "advance").map((x) => x.amount), 100);
    const paid = sum(m.filter((x) => x.kind === "payment").map((x) => x.amount), 100);
    return [w.length, sum(w.map((x) => x.kg), 1000), sum(w.map((x) => x.amount), 100), loans, paid, sum([loans, paid], 100)];
  };
  const days = [...new Set([...weighings.map((w) => w.day), ...money.map((m) => m.day)])].sort();
  return [
    {
      name: l.days,
      rows: [
        [l.date, l.ethDate, l.count, l.kg, l.bought, l.loans, l.payments, l.given],
        ...days.map((d): XlsxCell[] => [d, l.ethDay(d), ...line(weighings.filter((w) => w.day === d), money.filter((m) => m.day === d))]),
        [l.total, null, ...line(weighings, money)],
      ],
    },
    {
      name: l.weighings,
      rows: [
        [l.date, l.ethDate, l.number, l.farmer, l.kebele, l.grade, l.lot, l.kg, l.price, l.amount, l.moisture],
        ...weighings.map((w): XlsxCell[] => [w.day, l.ethDay(w.day), w.farmerNo, w.farmer, w.kebele, w.grade, w.lot, w.kg, w.price, w.amount, w.moisture || null]),
      ],
    },
    {
      name: l.money,
      rows: [
        [l.date, l.ethDate, l.number, l.farmer, l.kind, l.amount, l.method, l.note, l.by],
        ...money.map((m): XlsxCell[] => [m.day, l.ethDay(m.day), m.farmerNo, m.farmer, l.kindName(m.kind), m.amount, l.methodName(m.method), m.note || null, m.by]),
      ],
    },
  ];
}
