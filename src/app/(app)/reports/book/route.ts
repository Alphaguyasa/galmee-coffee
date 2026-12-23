import type { NextRequest } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatEthDay } from "@/lib/galmee/eth-calendar";
import { periodRange, PERIODS, stepsBack, type Period } from "@/lib/period";
import { periodBook } from "@/lib/period-book";
import { buildXlsx } from "@/lib/xlsx";
import { exportMoney, exportPurchases } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** The days of a report for the accountant as an Excel file (owner and managers). */
export async function GET(request: NextRequest) {
  const { profile } = await getSession();
  if (profile.role === "staff") return new Response(null, { status: 403 });
  const params = request.nextUrl.searchParams;
  const period: Period = PERIODS.find((p) => p === params.get("period")) ?? "today";
  const { from, to } = periodRange(period, addisToday(), stepsBack(params.get("back")));
  const [weighings, money, t, tMethods, locale] = await Promise.all([exportPurchases(from, to), exportMoney(from, to), getTranslations("periodBook"), getTranslations("methods"), getLocale() as Promise<Locale>]);
  const sheets = periodBook(weighings, money, {
    days: t("days"), weighings: t("weighings"), money: t("money"), date: t("date"), ethDate: t("ethDate"), count: t("count"), kg: t("kg"), bought: t("bought"), loans: t("loans"), payments: t("payments"), given: t("given"), total: t("total"),
    number: t("number"), farmer: t("farmer"), kebele: t("kebele"), grade: t("grade"), lot: t("lot"), price: t("price"), amount: t("amount"), moisture: t("moisture"), kind: t("kind"), method: t("method"), note: t("note"), by: t("by"),
    ethDay: (d) => formatEthDay(d, locale, false),
    kindName: (k) => t(k),
    methodName: (m) => (tMethods.has(m) ? tMethods(m) : m),
  });
  return new Response(buildXlsx(sheets).buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="coffee-${from}-to-${to}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
