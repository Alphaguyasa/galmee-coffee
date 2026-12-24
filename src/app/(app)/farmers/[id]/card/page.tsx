import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { PaperLang } from "@/components/coffee/paper-lang";
import { cardPaperFromParam, LinkSwitch } from "@/components/coffee/paper-switch";
import { PrintButton } from "@/components/coffee/print-button";
import { FarmerCards } from "@/components/galmee/farmer-card";
import { addisDay, isoToEth } from "@/lib/galmee/eth-calendar";
import { getPaperLocale } from "@/lib/paper-locale";
import { getFarmerCard } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

/** One farmer's card, to print on the 80 mm roll or on A6. */
export default async function FarmerCardPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paper?: string }> }) {
  const [{ id: idRaw }, { paper: paperParam }] = await Promise.all([params, searchParams]);
  const id = idSchema.safeParse(idRaw).data;
  if (!id) notFound();
  const paper = cardPaperFromParam(paperParam);
  const [t, locale, card, { tenant }] = await Promise.all([getTranslations("cards"), getPaperLocale(), getFarmerCard(id), getSession()]);
  if (!card) notFound();
  if (!card.code) redirect(`/farmers/${id}`);
  const href = `/farmers/${id}/card`;

  return (
    <div className="grid grid-cols-1 gap-4 print:block">
      <div className="grid gap-3 print:hidden">
        <Link href={`/farmers/${id}`} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground"><ChevronLeft className="size-4" aria-hidden />{card.name}</Link>
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("cardTitle")}</h1>
        <LinkSwitch label={t("paper")} options={[{ href, text: "80 mm", current: paper === "80" }, { href: `${href}?paper=a6`, text: "A6", current: paper === "a6" }]} />
        <PaperLang lang={locale} />
        <div><PrintButton label={t("print")} /></div>
      </div>
      <FarmerCards format={paper} cards={[{ lang: locale, collector: tenant.name, name: card.name, kebele: card.kebele, farmerNo: card.no, code: card.code, seasonYear: isoToEth(addisDay()).year }]} />
    </div>
  );
}
