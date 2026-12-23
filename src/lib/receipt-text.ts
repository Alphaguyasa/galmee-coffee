import type { Locale } from "@/i18n/config";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { formatBirr, formatKg } from "@/lib/money";

type Receipt = { id: string; day: string; farmer: string; grade: string; kg: number; price: number; amount: number; due: number };

/** The receipt of a weighing in the few lines of an SMS. `t` reads the "receipt" messages. */
export function receiptText(business: string, r: Receipt, t: (key: "farmer" | "stillOwes" | "nowDue" | "number", values?: Record<string, string>) => string, locale: Locale): string {
  const birr = (n: number) => formatBirr(n, locale);
  return [
    `${business}, ${formatEthiopianDate(r.day, locale)}`,
    t("farmer", { name: r.farmer }),
    `${r.grade}: ${formatKg(r.kg)} kg × ${birr(r.price)} = ${birr(r.amount)}`,
    `${t(r.due < 0 ? "stillOwes" : "nowDue")}: ${birr(Math.abs(r.due))}`,
    t("number", { no: r.id.slice(0, 8).toUpperCase() }),
  ].join("\n");
}
