import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ShoppingBasket } from "lucide-react";
import { EmptyState } from "@/components/galmee/empty-state";
import { ListRow, ListSheet } from "@/components/galmee/list-row";
import { DayNav } from "@/components/coffee/day-nav";
import { PhoneQueue } from "@/components/coffee/phone-queue";
import { Readout } from "@/components/coffee/readout";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatBirr, formatKg } from "@/lib/money";
import { dailyByGrade, dayMoney, dayPurchases } from "@/server/dal/coffee";
import { listCashHeld } from "@/server/dal/clerk-cash";
import { getSession } from "@/server/dal/session";
import { daySchema } from "@/server/validation";
import { ThemeSetting } from "@/components/galmee/theme-setting";

/** Weighings listed before "show all"; the figures above always count every one. */
const SHOWN = 50;

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ day?: string; list?: string }> }) {
  const { day: dayRaw, list } = await searchParams;
  const day = daySchema.safeParse(dayRaw).data ?? addisToday();
  const locale = (await getLocale()) as Locale;
  const [t, tCash, tKind, tMethods, grades, purchases, money, held, { profile, userId, tenant }] = await Promise.all([getTranslations("today"), getTranslations("cash"), getTranslations("statement"), getTranslations("methods"), dailyByGrade(day), dayPurchases(day), dayMoney(day), listCashHeld(), getSession()]);
  const totalKg = grades.reduce((sum, g) => sum + g.kg, 0);
  const totalAmount = grades.reduce((sum, g) => sum + g.amount, 0);
  const shown = list === "all" ? purchases : purchases.slice(0, SHOWN);
  const sum = (rows: typeof money) => rows.reduce((cents, m) => cents + Math.round(m.amount * 100), 0) / 100;
  const cash = sum(money.filter((m) => m.method === "cash"));
  const given = [
    { key: "givenCash", amount: cash },
    { key: "givenOther", amount: sum(money.filter((m) => m.method !== "cash")) },
  ].filter((g) => g.amount > 0);
  // Everyone who carries cash sees what should be left of it.
  const mine = held?.find((h) => h.userId === userId);
  const farmers = new Set(purchases.map((p) => p.farmerId)).size;

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <div className="flex flex-wrap justify-end gap-2">
          <Link href="/pay" className={buttonVariants({ variant: "outline" })}>{t("pay")}</Link>
          <Link href="/buy" className={buttonVariants()}>{t("buy")}</Link>
        </div>
      </div>
      <PhoneQueue owner={{ userId, tenantId: tenant.id }} />
      {mine ? (
        <Link href="/cash" className="num rounded-md border bg-card p-3 font-semibold">
          {mine.held < 0 ? tCash("youOver", { amount: formatBirr(-mine.held, locale) }) : tCash("youHold", { amount: formatBirr(mine.held, locale) })}
        </Link>
      ) : null}
      <DayNav path="/" day={day} maxToday />
      <Readout label={t("bought")} value={formatKg(totalKg)} unit="kg">
        {formatBirr(totalAmount, locale)} · {t("farmers", { count: farmers })}
      </Readout>

      <Link href="/prices" className="inline-flex min-h-11 items-center justify-self-start text-sm font-semibold text-primary underline underline-offset-4">{t("prices")}</Link>
      {profile.role !== "staff" ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/reports" className="text-sm font-semibold text-primary underline underline-offset-4">{t("reports")}</Link>
          <Link href="/risk" className="text-sm font-semibold text-primary underline underline-offset-4">{t("risk")}</Link>
          <Link href="/cash" className="text-sm font-semibold text-primary underline underline-offset-4">{tCash("link")}</Link>
        </div>
      ) : null}

      {grades.length === 0 ? (
        <EmptyState
          icon={ShoppingBasket}
          message={t("empty")}
          action={<Link href="/buy" className={buttonVariants()}>{t("buy")}</Link>}
        />
      ) : (
        <>
          <section className="grid gap-2">
            <h2 className="font-semibold">{t("byGrade")}</h2>
            <ListSheet>
              {grades.map((g) => (
                <ListRow
                  key={g.gradeId}
                  title={g.name}
                  sub={<span className="num">{t("avgPrice", { price: formatBirr(g.avgPrice, locale) })}</span>}
                  right={
                    <>
                      <span className="num text-xl font-bold whitespace-nowrap">{formatKg(g.kg)} kg</span>
                      <span className="num text-sm text-muted-foreground">{formatBirr(g.amount, locale)}</span>
                    </>
                  }
                />
              ))}
            </ListSheet>
          </section>
          <section className="grid gap-2">
            <h2 className="font-semibold">{t("weighings")}</h2>
            <ListSheet>
              {shown.map((p) => (
                <ListRow
                  key={p.id}
                  href={`/farmers/${p.farmerId}`}
                  title={p.farmer}
                  sub={<span className="num truncate">{p.grade} · {p.lot}</span>}
                  right={
                    <>
                      <span className="num font-semibold whitespace-nowrap">{formatKg(p.kg)} kg</span>
                      <span className="num text-sm text-muted-foreground">{formatBirr(p.amount, locale)}</span>
                    </>
                  }
                />
              ))}
            </ListSheet>
            {shown.length < purchases.length ? (
              <Link href={`/?day=${day}&list=all`} prefetch={false} className={buttonVariants({ variant: "outline" })}>
                {t("showAll", { count: purchases.length })}
              </Link>
            ) : null}
          </section>
        </>
      )}
      {money.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="font-semibold">{t("given")}</h2>
          <dl className="grid gap-1 rounded-md border bg-card p-3">
            {given.map((g) => (
              <div key={g.key} className="flex items-baseline justify-between gap-2">
                <dt>{t(g.key)}</dt>
                <dd className="num text-lg font-bold">{formatBirr(g.amount, locale)}</dd>
              </div>
            ))}
          </dl>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">{t("givenList", { count: money.length })}</summary>
            <ListSheet>
              {money.map((m) => (
                <ListRow
                  key={m.id}
                  href={`/farmers/${m.farmerId}`}
                  title={m.farmer}
                  sub={`${tKind(m.kind === "payment" ? "kindPayment" : "kindAdvance")} · ${tMethods(m.method)}`}
                  right={<span className="num font-semibold whitespace-nowrap">{formatBirr(m.amount, locale)}</span>}
                />
              ))}
            </ListSheet>
          </details>
        </section>
      ) : null}
      {/* On a phone the header has no room: the screen theme sits at the end of home (the side bar has it on wide screens). */}
      <ThemeSetting className="md:hidden" />
    </div>
  );
}
