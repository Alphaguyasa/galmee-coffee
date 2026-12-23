import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { Readout } from "@/components/coffee/readout";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatEthRange } from "@/lib/galmee/eth-calendar";
import { formatBirr, formatKg } from "@/lib/money";
import { MAX_BACK, periodRange, PERIODS, stepsBack, type Period } from "@/lib/period";
import { cn } from "@/lib/utils";
import { periodBreakdown, periodByPoint, periodReport } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** The owner's one-file copy of every record (served by /reports/export-all). */
async function ExportAll() {
  const t = await getTranslations("export");
  return (
    <section aria-labelledby="export-all" className="grid gap-2 border-t pt-5 md:max-w-md">
      <h2 id="export-all" className="text-lg font-bold">{t("title")}</h2>
      <p className="text-muted-foreground">{t("hint")}</p>
      <a href="/reports/export-all" download className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-11 max-w-full justify-self-start py-2 whitespace-normal")}>
        <Download aria-hidden className="size-4" />
        {t("button")}
      </a>
    </section>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string; back?: string }> }) {
  const { profile } = await getSession();
  if (profile.role === "staff") redirect("/");
  const { period: raw, back: rawBack } = await searchParams;
  const period: Period = PERIODS.find((p) => p === raw) ?? "today";
  const back = stepsBack(rawBack);
  const { from, to } = periodRange(period, addisToday(), back);
  const href = (steps: number) => `/reports?period=${period}${steps ? `&back=${steps}` : ""}`;
  const locale = (await getLocale()) as Locale;
  const [t, report, { clerks, kebeles }, points] = await Promise.all([getTranslations("reports"), periodReport(from, to), periodBreakdown(from, to), periodByPoint(from, to)]);
  const totalKg = report.grades.reduce((sum, g) => sum + g.kg, 0);
  const totalAmount = report.grades.reduce((sum, g) => sum + g.amount, 0);

  return (
    <div className="grid gap-4 *:min-w-0">
      <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
      <nav aria-label={t("title")} className="grid grid-cols-3 gap-2">
        {PERIODS.map((p) => (
          <Link key={p} href={`/reports?period=${p}`} aria-current={p === period ? "page" : undefined}
            className={cn("flex min-h-12 min-w-0 items-center justify-center rounded-md border bg-card px-2 text-center text-sm break-words hyphens-auto", p === period && "border-primary bg-accent font-semibold")}>
            {t(p)}
          </Link>
        ))}
      </nav>
      <Link href="/reports/season" className="flex min-h-12 items-center justify-between gap-3 rounded-md border bg-card px-3 font-semibold text-primary">
        <span className="min-w-0 py-2">{t("seasonLink")}</span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Link>
      <nav aria-label={t("otherDays")} className="flex items-center justify-between gap-2 rounded-md border bg-card p-1">
        {back < MAX_BACK ? (
          <Link href={href(back + 1)} prefetch={false} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-11")} aria-label={t("earlier")}>
            <ChevronLeft aria-hidden />
          </Link>
        ) : (
          <span className="size-11" aria-hidden />
        )}
        <p className="num text-center font-semibold">{formatEthRange(from, to, locale)}</p>
        {back > 0 ? (
          <Link href={href(back - 1)} prefetch={false} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-11")} aria-label={t("later")}>
            <ChevronRight aria-hidden />
          </Link>
        ) : (
          <span className="size-11" aria-hidden />
        )}
      </nav>
      <Readout label={t("bought")} value={formatKg(totalKg)} unit="kg">{formatBirr(totalAmount, locale)}</Readout>

      {report.grades.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : (
        <section className="grid gap-2">
          <h2 className="font-semibold">{t("byGrade")}</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {report.grades.map((g) => (
              <li key={g.gradeId} className="grid gap-1 rounded-md border bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate font-semibold">{g.name}</span>
                  <span className="num text-xl font-bold whitespace-nowrap">{formatKg(g.kg)} kg</span>
                </div>
                <p className="num text-sm">{formatBirr(g.amount, locale)}</p>
                <p className="num text-sm text-muted-foreground">{t("line", { count: g.purchases, farmers: g.farmers, price: formatBirr(g.avgPrice, locale) })}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {clerks.length > 0 ? (
        <section className="grid gap-2" aria-labelledby="by-clerk">
          <h2 id="by-clerk" className="font-semibold">{t("byClerk")}</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {clerks.map((c) => (
              <li key={c.userId} className="grid content-start gap-1 rounded-md border bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 break-words font-semibold">{c.fullName ?? t("formerClerk")}</span>
                  {c.weighings > 0 ? <span className="num text-xl font-bold whitespace-nowrap">{formatKg(c.kg)} kg</span> : null}
                </div>
                {c.weighings > 0 ? <p className="num text-sm">{t("clerkLine", { count: c.weighings })} · {formatBirr(c.amount, locale)}</p> : null}
                {c.advances > 0 ? <p className="num text-sm">{t("clerkAdvances", { count: c.advances, amount: formatBirr(c.advanced, locale) })}</p> : null}
                {c.paid > 0 ? <p className="num text-sm">{t("clerkPaid", { amount: formatBirr(c.paid, locale) })}</p> : null}
                {c.advancedNoCoffee > 0 ? (
                  <p className="num text-sm font-semibold text-urgent">{t("clerkNoCoffee", { count: c.farmersNoCoffee, amount: formatBirr(c.advancedNoCoffee, locale) })}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {points.some((p) => p.pointId) ? (
        <section className="grid gap-2" aria-labelledby="by-point">
          <h2 id="by-point" className="font-semibold">{t("byPoint")}</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {points.map((p) => (
              <li key={p.pointId ?? "none"} className="grid content-start gap-1 rounded-md border bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 break-words font-semibold">{p.name ?? t("noPoint")}</span>
                  <span className="num text-xl font-bold whitespace-nowrap">{formatKg(p.kg)} kg</span>
                </div>
                <p className="num text-sm">{formatBirr(p.amount, locale)}</p>
                <p className="num text-sm text-muted-foreground">{t("line", { count: p.purchases, farmers: p.farmers, price: formatBirr(p.avgPrice, locale) })}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {kebeles.length > 1 ? (
        <section className="grid gap-2" aria-labelledby="by-kebele">
          <h2 id="by-kebele" className="font-semibold">{t("byKebele")}</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {kebeles.map((k) => (
              <li key={k.kebele} className="grid content-start gap-1 rounded-md border bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 break-words font-semibold">{k.kebele}</span>
                  {k.weighings > 0 ? <span className="num text-xl font-bold whitespace-nowrap">{formatKg(k.kg)} kg</span> : null}
                </div>
                {k.weighings > 0 ? (
                  <>
                    <p className="num text-sm">{formatBirr(k.amount, locale)}</p>
                    <p className="num text-sm text-muted-foreground">{t("line", { count: k.weighings, farmers: k.farmers, price: formatBirr(k.avgPrice, locale) })}</p>
                  </>
                ) : null}
                {k.advanced > 0 ? <p className="num text-sm">{t("kebeleAdvanced", { amount: formatBirr(k.advanced, locale) })}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-1 rounded-md border bg-card p-3">
        <h2 className="font-semibold">{t("moneyOut")}</h2>
        <p className="num flex justify-between gap-2"><span>{t("advanced")}</span><span>{formatBirr(report.advanced, locale)}</span></p>
        <p className="num flex justify-between gap-2"><span>{t("paid")}</span><span>{formatBirr(report.paid, locale)}</span></p>
      </section>

      <div className="flex flex-wrap gap-2">
        <a href={`/reports/book?period=${period}&back=${back}`} download className={cn(buttonVariants({ variant: "outline" }), "h-auto min-h-11 whitespace-normal")}>{t("bookFile")}</a>
        <a href={`/reports/export?period=${period}&back=${back}`} className={buttonVariants({ variant: "outline" })}>{t("export")}</a>
      </div>

      {profile.role === "owner" ? <ExportAll /> : null}
    </div>
  );
}
