import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { ProformaMaker } from "@/components/galmee/proforma-maker";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { isoToEth } from "@/lib/galmee/eth-calendar";
import { newProforma, proformaNumber, proformaStrings } from "@/lib/galmee/proforma";
import { lastSoldPrices } from "@/lib/lot-offer";
import { listLots } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

/** The price offer an exporter or a roaster asks for: from one lot in the warehouse, or empty. Owner and managers. */
export default async function ProformaPage({ searchParams }: { searchParams: Promise<{ lot?: string }> }) {
  const { tenant, profile, userId } = await getSession();
  if (profile.role === "staff") redirect("/");
  const [query, lots, t, locale] = await Promise.all([searchParams, listLots(), getTranslations("lotPage"), getLocale() as Promise<Locale>]);
  const today = addisToday();
  const id = idSchema.safeParse(query.lot).data;
  const lot = lots.find((l) => l.id === id);
  const prices = lastSoldPrices(lots);
  const s = proformaStrings(locale);
  const start = newProforma({
    source: lot ? `lot:${lot.id}` : "",
    number: proformaNumber(isoToEth(today), 1),
    lang: locale,
    lines: lot ? [{ name: t("offerLine", { grade: lot.grade, code: lot.code }), qty: String(lot.kg), price: String(prices.find((p) => p.grade === lot.grade)?.price ?? "") }] : undefined,
  });

  return (
    <div className="grid max-w-2xl grid-cols-1 gap-5 print:max-w-none">
      <div className="grid gap-1 print:hidden">
        <Link href={lot ? `/stock/lot/${lot.id}` : "/stock"} className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm text-muted-foreground">
          <ChevronLeft className="size-4" aria-hidden />
          {lot ? t("title", { code: lot.code }) : t("back")}
        </Link>
        <h1 className="text-[1.5625rem] leading-tight font-bold">{s.title}</h1>
        <p className="text-muted-foreground">{s.intro}</p>
        {lot ? <p className="text-sm text-muted-foreground">{t("offerHint")}</p> : null}
      </div>
      <ProformaMaker
        lang={locale}
        scope={`coffee:${tenant.id}:${userId}`}
        today={today}
        business={{ name: tenant.name, logoUrl: tenant.logoUrl, contact: null }}
        start={start}
        prices={prices.map((p) => ({ name: t("offerKilo", { grade: p.grade }), price: p.price }))}
      />
    </div>
  );
}
