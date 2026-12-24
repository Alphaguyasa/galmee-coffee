import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Readout } from "@/components/coffee/readout";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { moveStrings } from "@/lib/galmee/cash-moves";
import { formatBirr, formatKg } from "@/lib/money";
import { changePercent, sumGrades, weekLines } from "@/lib/season-report";
import { cn } from "@/lib/utils";
import { getSeasonReport } from "@/server/dal/season-report";
import { getSession } from "@/server/dal/session";

/** The season in one look: kilos and price week by week, against last season, and what the lots brought in. */
export default async function SeasonPage({ searchParams }: { searchParams: Promise<{ season?: string; grade?: string }> }) {
  const { profile } = await getSession();
  if (profile.role === "staff") redirect("/");
  const query = await searchParams;
  const last = query.season === "last";
  const [report, t, tr, locale] = await Promise.all([getSeasonReport(addisToday(), last), getTranslations("season"), getTranslations("reports"), getLocale() as Promise<Locale>]);
  const { window, grades, before, lots } = report;
  const grade = grades.find((g) => g.gradeId === query.grade)?.gradeId;
  const moves = moveStrings(locale);
  // All expenses of the season stand against the lots sold so far; the lots still in the store have yet to earn theirs.
  const afterExpenses = (Math.round(lots.margin * 100) - Math.round(report.expenses.total * 100)) / 100;
  const birr = (n: number) => formatBirr(n, locale);
  const date = (d: string) => formatEthiopianDate(d, locale, { withEra: false });
  const all = sumGrades(grades);
  const weeks = weekLines(report.weeks, grade);
  const top = Math.max(...weeks.map((w) => w.kg), 0);
  const href = (season: boolean, g?: string) => {
    const q = new URLSearchParams({ ...(season ? { season: "last" } : {}), ...(g ? { grade: g } : {}) }).toString();
    return `/reports/season${q ? `?${q}` : ""}`;
  };
  const tab = (active: boolean) =>
    cn("flex min-h-12 min-w-0 items-center justify-center rounded-md border bg-card px-3 text-center text-sm break-words", active && "border-primary bg-accent font-semibold");
  const against = (now: number, then: number) => {
    const p = changePercent(now, then);
    return p === null ? null : t(p < 0 ? "less" : p > 0 ? "more" : "same", { percent: Math.abs(p) });
  };
  const facts = (rows: [string, string][]) => (
    <dl className="grid gap-1">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="min-w-0 break-words">{label}</dt>
          <dd className="num shrink-0 font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className="grid gap-5 *:min-w-0 md:max-w-3xl">
      <div className="grid gap-1">
        <Link href="/reports" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-primary">
          <ArrowLeft aria-hidden className="size-4 shrink-0" />
          {tr("title")}
        </Link>
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <p className="num text-sm text-muted-foreground">{tr("range", { from: date(window.from), to: date(window.to) })}</p>
      </div>
      <nav aria-label={t("title")} className="grid grid-cols-2 gap-2">
        <Link href={href(false, grade)} aria-current={last ? undefined : "page"} className={tab(!last)}>{t(window.inSeason || last ? "thisSeason" : "latestSeason")}</Link>
        <Link href={href(true, grade)} aria-current={last ? "page" : undefined} className={tab(last)}>{t("seasonBefore")}</Link>
      </nav>

      <Readout label={tr("bought")} value={formatKg(all.kg)} unit="kg">
        {birr(all.amount)}
        {all.price !== null ? ` · ${t("perKg", { price: birr(all.price) })}` : ""}
      </Readout>

      {before.kg > 0 ? (
        <section className="grid gap-2 rounded-md border bg-card p-3" aria-labelledby="before">
          <h2 id="before" className="font-semibold">{t("beforeTitle", { date: date(before.to) })}</h2>
          {facts([
            [t("kilos"), `${formatKg(before.kg)} kg`],
            [t("spent"), birr(before.amount)],
            [t("price"), before.price === null ? "–" : birr(before.price)],
          ])}
          <p className="text-sm">
            {[
              against(all.kg, before.kg) ? t("nowKilos", { change: against(all.kg, before.kg) ?? "" }) : null,
              all.price !== null && before.price !== null ? t("nowPrice", { change: against(all.price, before.price) ?? "" }) : null,
            ].filter(Boolean).join(" ")}
          </p>
        </section>
      ) : null}

      {all.purchases === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : (
        <section className="grid gap-2" aria-labelledby="weeks">
          <h2 id="weeks" className="font-semibold">{t("weeks")}</h2>
          {grades.length > 1 ? (
            <nav aria-label={tr("byGrade")} className="flex flex-wrap gap-2">
              <Link href={href(last)} scroll={false} aria-current={grade ? undefined : "true"} className={tab(!grade)}>{t("allGrades")}</Link>
              {grades.map((g) => (
                <Link key={g.gradeId} href={href(last, g.gradeId)} scroll={false} aria-current={grade === g.gradeId ? "true" : undefined} className={tab(grade === g.gradeId)}>{g.name}</Link>
              ))}
            </nav>
          ) : null}
          <ol className="divide-y rounded-md border bg-card">
            {[...weeks].reverse().map((w) => (
              <li key={w.from} className="grid gap-1 px-3 py-2">
                <div className="num flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-sm text-muted-foreground">{date(w.from)} – {date(w.to)}</span>
                  <span className="shrink-0 font-semibold">{formatKg(w.kg)} kg</span>
                </div>
                <svg aria-hidden className="h-2 w-full" preserveAspectRatio="none" viewBox="0 0 100 2">
                  <rect width="100" height="2" className="fill-muted" />
                  <rect width={top > 0 ? (w.kg / top) * 100 : 0} height="2" className="fill-primary" />
                </svg>
                {w.price !== null ? <p className="num text-sm">{t("perKg", { price: birr(w.price) })} · {birr(w.amount)}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      )}

      {grades.length > 0 ? (
        <section className="grid gap-2" aria-labelledby="grades">
          <h2 id="grades" className="font-semibold">{tr("byGrade")}</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {grades.map((g) => (
              <li key={g.gradeId} className="grid gap-1 rounded-md border bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 font-semibold break-words">{g.name}</span>
                  <span className="num text-xl font-bold whitespace-nowrap">{formatKg(g.kg)} kg</span>
                </div>
                <p className="num text-sm">{birr(g.amount)}</p>
                <p className="num text-sm text-muted-foreground">{tr("line", { count: g.purchases, farmers: g.farmers, price: birr(g.avgPrice) })}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-2 rounded-md border bg-card p-3" aria-labelledby="money">
        <h2 id="money" className="font-semibold">{tr("moneyOut")}</h2>
        {facts([[tr("advanced"), birr(report.advanced)], [tr("paid"), birr(report.paid)]])}
      </section>

      <section className="grid gap-2 rounded-md border bg-card p-3" aria-labelledby="expenses">
        <h2 id="expenses" className="font-semibold">{t("expenses")}</h2>
        {report.expenses.kinds.length === 0
          ? <p className="text-sm text-muted-foreground">{t("noExpenses")}</p>
          : facts([...report.expenses.kinds.map((k): [string, string] => [moves.categories[k.category], birr(k.amount)]), [moves.total, birr(report.expenses.total)]])}
        <Link href="/money-out" className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline underline-offset-4">{t("addExpense")}</Link>
      </section>

      {lots.sold + lots.unsold > 0 ? (
        <section className="grid gap-2 rounded-md border bg-card p-3" aria-labelledby="lots">
          <h2 id="lots" className="font-semibold">{t("lots")}</h2>
          {facts([
            ...(lots.sold > 0
              ? ([
                  [t("sold", { count: lots.sold }), `${formatKg(lots.soldKg)} kg`],
                  [t("received"), birr(lots.soldAmount)],
                  [t(lots.margin < 0 ? "loss" : "left"), birr(Math.abs(lots.margin))],
                  ...(report.expenses.total > 0 ? [[t(afterExpenses < 0 ? "lossAfterExpenses" : "leftAfterExpenses"), birr(Math.abs(afterExpenses))]] : []),
                ] as [string, string][])
              : []),
            ...(lots.unsold > 0
              ? ([
                  [t("unsold", { count: lots.unsold }), `${formatKg(lots.unsoldKg)} kg`],
                  [t("unsoldCost"), birr(lots.unsoldCost)],
                ] as [string, string][])
              : []),
          ])}
          <p className="text-sm text-muted-foreground">{t(report.expenses.total > 0 ? "lotsNoteExpenses" : "lotsNote")}</p>
        </section>
      ) : null}
    </div>
  );
}
