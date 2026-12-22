import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock, HandCoins } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/galmee/empty-state";
import { ListRow, ListSheet } from "@/components/galmee/list-row";
import { StatusBadge } from "@/components/galmee/status-badge";
import { Readout } from "@/components/coffee/readout";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { DEFAULT_STALL_DAYS } from "@/lib/advance-risk";
import { addisToday } from "@/lib/day";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { farmerCardNumber } from "@/lib/galmee/farmer-card";
import { formatBirr, formatKg } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getAdvanceRisk } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** Advance risk board: who still owes an advance, how much, and who has gone quiet. Owner and manager only. */
export default async function RiskPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { profile } = await getSession();
  if (profile.role === "staff") redirect("/");
  const { show } = await searchParams;
  const onlyUnder = show === "underwater";
  const today = addisToday();
  const [board, t, locale] = await Promise.all([getAdvanceRisk(today), getTranslations("risk"), getLocale() as Promise<Locale>]);
  const birr = (n: number) => formatBirr(n, locale);
  const date = (d: string) => formatEthiopianDate(d, locale, { withEra: false });
  const rows = onlyUnder ? board.rows.filter((r) => r.underwater) : board.rows;

  return (
    <div className="grid gap-4 md:max-w-2xl">
      <div className="grid gap-1">
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">
          {board.window.inSeason
            ? t("season", { from: date(board.window.from) })
            : t("closed", { from: date(board.window.from), to: date(board.window.to) })}
        </p>
      </div>

      <Readout label={t("out")} value={birr(board.outstanding)}>
        {t("farmers", { count: board.rows.length })}
      </Readout>
      <section className="grid gap-1 rounded-md border border-urgent/40 bg-urgent/5 p-4" aria-labelledby="under">
        <h2 id="under" className="text-sm font-semibold">
          {t("underwater", { days: DEFAULT_STALL_DAYS })}
        </h2>
        <p className="num text-2xl font-bold text-urgent">{birr(board.underwaterAmount)}</p>
        <p className="num text-sm">{t("farmers", { count: board.underwaterFarmers })}</p>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label={t("filter")}>
        {(["all", "underwater"] as const).map((f) => {
          const active = (f === "underwater") === onlyUnder;
          return (
            <Link
              key={f}
              href={f === "all" ? "/risk" : "/risk?show=underwater"}
              aria-current={active ? "page" : undefined}
              className={cn(buttonVariants({ variant: active ? "default" : "outline" }), !active && "bg-card")}
            >
              {t(f === "all" ? "showAll" : "showUnderwater")}
            </Link>
          );
        })}
      </nav>

      {rows.length === 0 ? (
        <EmptyState icon={HandCoins} message={t(onlyUnder ? "emptyUnderwater" : "empty")} />
      ) : (
        <ListSheet>
          {rows.map((r) => (
            <ListRow
              key={r.farmerId}
              href={`/farmers/${r.farmerId}`}
              title={`${farmerCardNumber(r.no)} ${r.name}`}
              sub={
                <>
                  <span>{r.kebele}</span>
                  <span className="num">
                    {r.lastDelivery ? t("lastCoffee", { date: date(r.lastDelivery) }) : t("noCoffee")}
                    {r.kgSeason > 0 ? ` · ${formatKg(r.kgSeason)} kg` : ""}
                  </span>
                  <span className="num">
                    {r.weeksToRecover === null ? t("paceUnknown") : t("pace", { weeks: r.weeksToRecover })}
                  </span>
                  {r.projected !== null && r.expectedKg !== null ? (
                    <span className={cn("num", r.projected > 0 && "font-semibold text-urgent")}>
                      {r.projected > 0
                        ? t("endShort", { kg: formatKg(r.expectedKg), amount: birr(r.projected) })
                        : t("endCovered", { kg: formatKg(r.expectedKg) })}
                    </span>
                  ) : null}
                </>
              }
              right={
                <>
                  <span className="num text-lg font-bold whitespace-nowrap">{birr(r.outstanding)}</span>
                  <StatusBadge tone={r.underwater ? "urgent" : "neutral"} icon={Clock}>
                    {t("quiet", { days: r.daysStale })}
                  </StatusBadge>
                </>
              }
            />
          ))}
        </ListSheet>
      )}
      <p className="text-sm text-muted-foreground">{t("hint")}</p>
      {board.shareRemaining !== null ? (
        <p className="num text-sm text-muted-foreground">{t("curve", { percent: Math.round(board.shareRemaining * 100) })}</p>
      ) : null}
    </div>
  );
}
