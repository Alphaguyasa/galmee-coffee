import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, MessageSquareText, Phone, Users } from "lucide-react";
import { Readout } from "@/components/coffee/readout";
import { EmptyState } from "@/components/galmee/empty-state";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { farmerCardNumber } from "@/lib/galmee/farmer-card";
import { formatKg } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getQuietFarmers } from "@/server/dal/season-report";
import { getSession } from "@/server/dal/session";

const SHOWN = 100;

/** Who brought coffee last season and stays away in this one: the farmers to call before somebody else has them. */
export default async function QuietFarmersPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const { profile } = await getSession();
  if (profile.role === "staff") redirect("/farmers");
  const [{ all }, quiet, t, locale] = await Promise.all([searchParams, getQuietFarmers(addisToday()), getTranslations("quiet"), getLocale() as Promise<Locale>]);
  const day = (d: string) => formatEthiopianDate(d, locale, { withEra: false });
  const shown = all === "1" ? quiet.rows : quiet.rows.slice(0, SHOWN);
  return (
    <div className="grid max-w-2xl grid-cols-1 gap-4">
      <Link href="/farmers" className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm text-muted-foreground">
        <ChevronLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
      <div className="grid gap-1">
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <p className="num text-sm text-muted-foreground">{t("compared", { from: day(quiet.now.from), to: day(quiet.now.to), beforeFrom: day(quiet.before.from), beforeTo: day(quiet.before.to) })}</p>
      </div>
      {quiet.rows.length === 0 ? (
        <EmptyState icon={Users} message={t("none")} />
      ) : (
        <>
          <Readout label={t("missing")} value={formatKg(quiet.missing)} unit="kg">
            {t("count", { count: quiet.rows.length, gone: quiet.gone })}
          </Readout>
          <Link href="/messages?about=come" prefetch={false} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-12 justify-self-start bg-card whitespace-normal")}>
            <MessageSquareText aria-hidden />
            {t("write")}
          </Link>
          <ul className="divide-y rounded-md border bg-card">
            {shown.map((f) => (
              <li key={f.id} className="flex items-stretch">
                <Link href={`/farmers/${f.id}`} prefetch={false} className="grid min-h-16 min-w-0 flex-1 gap-0.5 p-3 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                  <span className="font-semibold break-words">{f.name}</span>
                  <span className="num text-sm text-muted-foreground">{farmerCardNumber(f.no)} · {f.kebele}</span>
                  <span className="num text-sm">{f.now === 0 ? t("nothing", { before: formatKg(f.before) }) : t("less", { before: formatKg(f.before), now: formatKg(f.now) })}</span>
                </Link>
                {f.phone ? (
                  <a href={`tel:${f.phone}`} className="grid w-14 shrink-0 place-items-center border-l text-primary hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                    <Phone className="size-5" aria-hidden />
                    <span className="sr-only">{t("call", { name: f.name })}</span>
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
          {shown.length < quiet.rows.length ? (
            <Link href="/farmers/quiet?all=1" prefetch={false} className={buttonVariants({ variant: "outline" })}>
              {t("showAll", { count: quiet.rows.length })}
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}
