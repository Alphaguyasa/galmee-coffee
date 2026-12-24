import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, Tag } from "lucide-react";
import { PaperLang } from "@/components/coffee/paper-lang";
import { PrintButton } from "@/components/coffee/print-button";
import { EmptyState } from "@/components/galmee/empty-state";
import { ShareTextButton } from "@/components/galmee/share-text-button";
import { addisToday } from "@/lib/day";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { formatBirr } from "@/lib/money";
import { getPaperLocale } from "@/lib/paper-locale";
import { listGrades } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** Today's price of every grade, big enough for the wall at the scale, and as a text for the farmers. */
export default async function PricesPage() {
  const [t, grades, { tenant, profile }, locale, screenLang] = await Promise.all([getTranslations("prices"), listGrades(true), getSession(), getPaperLocale(), getLocale()]);
  const p = await getTranslations({ locale, namespace: "prices" });
  const priced = grades.filter((g) => g.defaultPrice > 0);
  const day = formatEthiopianDate(addisToday(), locale);
  const text = [p("textTitle", { business: tenant.name, date: day }), ...priced.map((g) => p("textLine", { grade: g.name, price: formatBirr(g.defaultPrice, locale) }))].join("\n");

  return (
    <div className="grid max-w-xl gap-4 print:max-w-none">
      <Link href="/" className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm text-muted-foreground print:hidden">
        <ChevronLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
      {priced.length === 0 ? (
        <>
          <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
          <EmptyState icon={Tag} message={t("none")} action={profile.role === "staff" ? undefined : <Link href="/setup" className="font-semibold underline underline-offset-4">{t("setup")}</Link>} />
        </>
      ) : (
        <>
          <PaperLang lang={locale} />
          <article lang={locale} className="grid gap-4 rounded-md border bg-card p-4 print:gap-10 print:border-0 print:p-6 print:text-center">
            <header>
              <p className="font-bold break-words print:text-4xl">{tenant.name}</p>
              <h1 className="text-[1.5625rem] leading-tight font-bold print:mt-4 print:text-5xl">{p("title")}</h1>
              <p className="num text-sm text-muted-foreground print:mt-2 print:text-2xl print:text-black">{day}</p>
            </header>
            <dl className="divide-y print:divide-black">
              {priced.map((g) => (
                <div key={g.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3 print:py-6">
                  <dt className="text-lg font-semibold break-words print:text-4xl">{g.name}</dt>
                  <dd className="num text-2xl font-bold whitespace-nowrap print:text-5xl">{formatBirr(g.defaultPrice, locale)}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-muted-foreground print:text-2xl print:text-black">{p("perKilo")}</p>
          </article>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 print:hidden">
            <PrintButton label={t("print")} />
            <ShareTextButton lang={screenLang} label={t("share")} text={text} />
          </div>
          {profile.role === "staff" ? null : (
            <Link href="/setup" className="inline-flex min-h-11 items-center justify-self-start text-sm font-semibold text-primary underline underline-offset-4 print:hidden">
              {t("setup")}
            </Link>
          )}
        </>
      )}
    </div>
  );
}
