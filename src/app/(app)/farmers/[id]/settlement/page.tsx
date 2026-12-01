import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, Scale } from "lucide-react";
import { PrintButton } from "@/components/coffee/print-button";
import { EmptyState } from "@/components/galmee/empty-state";
import type { Locale } from "@/i18n/config";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { formatBirr, formatKg } from "@/lib/money";
import { settleSeason } from "@/lib/settlement";
import { getFarmer, listSeasons } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ season?: string }> };

/** End-of-season settlement for one farmer: every weighing, advances, payments, bonus and what is left to pay. */
export default async function SettlementPage({ params, searchParams }: Props) {
  const { profile, tenant } = await getSession();
  if (profile.role === "staff") redirect("/");
  const id = idSchema.safeParse((await params).id).data;
  if (!id) notFound();
  const query = await searchParams;
  const locale = (await getLocale()) as Locale;
  const [t, seasons, data] = await Promise.all([getTranslations("settlement"), listSeasons(), getFarmer(id)]);
  if (!data) notFound();
  const { farmer, lines } = data;
  const back = (
    <Link href={`/farmers/${farmer.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground print:hidden">
      <ChevronLeft className="size-4" aria-hidden />{t("back")}
    </Link>
  );

  if (seasons.length === 0) {
    return (
      <div className="grid gap-4">
        {back}
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <EmptyState icon={Scale} message={t("noSeason")} action={<Link href="/setup" className="font-semibold underline underline-offset-4">{t("goToSetup")}</Link>} />
      </div>
    );
  }

  const seasonId = idSchema.safeParse(query.season).data;
  const season = seasons.find((s) => s.id === seasonId) ?? seasons[0];
  const s = settleSeason(lines, season);
  const birr = (n: number) => formatBirr(n, locale);
  const range = t("range", { from: formatEthiopianDate(season.startsOn, locale), to: formatEthiopianDate(season.endsOn, locale) });
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-2 ${strong ? "border-t pt-1 font-bold" : ""}`}>
      <dt>{label}</dt><dd className="shrink-0 text-right font-semibold whitespace-nowrap">{value}</dd>
    </div>
  );

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 print:hidden">
        {back}
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        {seasons.length > 1 ? (
          <nav aria-label={t("seasonPicker")} className="flex flex-wrap gap-2">
            {seasons.map((x) => (
              <Link
                key={x.id}
                href={`/farmers/${farmer.id}/settlement?season=${x.id}`}
                aria-current={x.id === season.id ? "page" : undefined}
                className="inline-flex min-h-11 items-center rounded-md border px-3 font-semibold aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
              >
                {x.name}
              </Link>
            ))}
          </nav>
        ) : null}
        <PrintButton label={t("print")} />
      </div>

      <article className="grid gap-3 rounded-md border bg-card p-4 print:rounded-none print:border-0 print:p-0">
        <header className="flex items-baseline justify-between gap-2 border-b pb-2">
          <p className="font-bold">{tenant.name}</p>
          <p className="num text-sm text-muted-foreground">{formatEthiopianDate(new Date(), locale)}</p>
        </header>
        <h2 className="text-lg font-bold">{t("heading", { season: season.name })}</h2>
        <p className="num text-sm text-muted-foreground">{range}</p>
        <p className="font-semibold">{farmer.name}</p>
        <p className="num -mt-2 text-sm text-muted-foreground">{t("farmerLine", { no: farmer.no, kebele: farmer.kebele })}</p>

        {s.purchases.length === 0 ? (
          <p>{t("noPurchases")}</p>
        ) : (
          <section className="grid gap-1">
            <h3 className="text-sm font-semibold text-muted-foreground">{t("weighings")}</h3>
            <ul className="num divide-y rounded-md border text-sm">
              {s.purchases.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-medium">{formatEthiopianDate(p.day, locale)}</p>
                    <p className="break-words text-muted-foreground">{p.label} · {formatKg(p.kg ?? 0)} {t("kg")}</p>
                  </div>
                  <p className="shrink-0 text-right font-semibold whitespace-nowrap">{birr(p.credit)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <dl className="num grid gap-1 rounded-md border p-3">
          {s.opening !== 0 ? row(s.opening > 0 ? t("openingOwed") : t("openingOwes"), birr(Math.abs(s.opening))) : null}
          {row(t("bought", { kg: formatKg(s.kg) }), birr(s.bought))}
          {s.advanced > 0 ? row(t("advanced"), `−${birr(s.advanced)}`) : null}
          {s.paid > 0 ? row(t("paid"), `−${birr(s.paid)}`) : null}
          {season.bonus > 0 ? row(t("bonus", { rate: birr(season.bonus) }), birr(s.bonus)) : null}
          {row(s.toSettle >= 0 ? t("toPay") : t("farmerOwes"), birr(Math.abs(s.toSettle)), true)}
        </dl>

        <div className="mt-6 grid grid-cols-2 gap-6 text-sm">
          <p className="border-t pt-1">{t("signBuyer")}</p>
          <p className="border-t pt-1">{t("signFarmer")}</p>
        </div>
      </article>
    </div>
  );
}
