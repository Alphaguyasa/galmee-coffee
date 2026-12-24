import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, Download, FileText, MapPin } from "lucide-react";
import { z } from "zod";
import { countLotAction } from "@/actions/lot-counts";
import { ActionForm } from "@/components/coffee/action-form";
import { DeliveryNote } from "@/components/coffee/delivery-note";
import { LotCountLine } from "@/components/coffee/lot-count-line";
import { PrintButton } from "@/components/coffee/print-button";
import { EmptyState } from "@/components/galmee/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { proformaStrings } from "@/lib/galmee/proforma";
import { formatKg } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getLot } from "@/server/dal/coffee";
import { plotCover } from "@/lib/plots";
import { listPlots } from "@/server/dal/plots";
import { listLotCounts } from "@/server/dal/lot-counts";
import { getSession } from "@/server/dal/session";

/** One lot: the kebeles and farmers it comes from, for the buyer, and the paper for the driver. No prices here. */
export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const [{ tenant, profile }, lot, counts, t, tCount, locale] = await Promise.all([getSession(), getLot(id.data), listLotCounts(id.data), getTranslations("lotPage"), getTranslations("lotCount"), getLocale() as Promise<Locale>]);
  if (!lot) notFound();
  const { origin } = lot;
  const [plots, tPlots] = await Promise.all([profile.role === "staff" ? null : listPlots(origin.farmers.map((f) => f.farmerId)), getTranslations("plots")]);
  const cover = plots && origin.farmers.length > 0 ? plotCover(origin.farmers, plots) : null;
  const day = (d: string) => formatEthiopianDate(d, locale);
  const th = "py-2 pl-3 text-right font-medium first:pl-0 first:text-left";
  const td = "num py-2 pl-3 text-right first:pl-0 first:text-left";

  return (
    <div className="grid max-w-2xl grid-cols-1 gap-6 print:max-w-none">
      <Link href="/stock" className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm text-muted-foreground print:hidden">
        <ChevronLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
      <div className="lot-origin grid grid-cols-1 gap-5">
        <div className="grid gap-1">
          <p className="hidden font-bold print:block">{tenant.name}</p>
          <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title", { code: lot.code })}</h1>
          <p className="num">{t("line", { grade: lot.grade, kg: formatKg(origin.kg), farmers: origin.farmers.length })}</p>
          {origin.firstDay && origin.lastDay ? <p className="num text-sm text-muted-foreground">{origin.firstDay === origin.lastDay ? t("oneDay", { day: day(origin.firstDay) }) : t("days", { from: day(origin.firstDay), to: day(origin.lastDay) })}</p> : null}
        </div>
        {origin.farmers.length === 0 ? (
          <EmptyState icon={MapPin} message={t("empty")} />
        ) : (
          <>
            <section aria-labelledby="by-kebele" className="grid gap-2">
              <h2 id="by-kebele" className="text-lg font-semibold">{t("byKebele")}</h2>
              <div role="region" aria-label={t("byKebele")} tabIndex={0} className="relative overflow-x-auto rounded-md border bg-card px-3 print:overflow-visible print:border-0 print:px-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th scope="col" className={th}>{t("kebele")}</th>
                      <th scope="col" className={th}>{t("farmers")}</th>
                      <th scope="col" className={th}>{t("kg")}</th>
                      <th scope="col" className={th}>{t("share")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {origin.kebeles.map((k) => (
                      <tr key={k.kebele} className="break-inside-avoid">
                        <th scope="row" className="py-2 text-left font-medium [overflow-wrap:anywhere]">{k.kebele}</th>
                        <td className={td}>{k.farmers}</td>
                        <td className={cn(td, "font-semibold")}>{formatKg(k.kg)}</td>
                        <td className={td}>{k.share}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-labelledby="by-farmer" className="grid gap-2">
              <h2 id="by-farmer" className="text-lg font-semibold">{t("byFarmer")}</h2>
              <div role="region" aria-label={t("byFarmer")} tabIndex={0} className="relative overflow-x-auto rounded-md border bg-card px-3 print:overflow-visible print:border-0 print:px-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th scope="col" className={th}>{t("number")}</th>
                      <th scope="col" className="py-2 pl-3 text-left font-medium">{t("name")}</th>
                      <th scope="col" className="py-2 pl-3 text-left font-medium">{t("kebele")}</th>
                      <th scope="col" className={th}>{t("weighings")}</th>
                      <th scope="col" className={th}>{t("kg")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {origin.farmers.map((f) => (
                      <tr key={f.farmerId} className="break-inside-avoid">
                        <td className={td}>{f.no}</td>
                        <th scope="row" className="py-2 pl-3 text-left font-medium [overflow-wrap:anywhere]">{f.name}</th>
                        <td className="py-2 pl-3 [overflow-wrap:anywhere]">{f.kebele}</td>
                        <td className={td}>{f.weighings}</td>
                        <td className={cn(td, "font-semibold")}>{formatKg(f.kg)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <div className="grid gap-1 print:hidden">
              <div className="flex flex-wrap gap-2">
                <PrintButton label={t("printOrigin")} />
                <a href={`/stock/lot/${lot.id}/file`} download className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-12 whitespace-normal")}>
                  <Download aria-hidden />
                  {t("file")}
                </a>
              </div>
              <p className="text-sm text-muted-foreground">{t("fileHint")}</p>
            </div>
          </>
        )}
      </div>
      {cover ? (
        <section className="grid gap-2 rounded-md border bg-card p-3 print:hidden" aria-labelledby="fields">
          <h2 id="fields" className="font-semibold">{tPlots("lotTitle")}</h2>
          <p className="num text-sm">{tPlots("lotLine", { have: cover.withPlot, all: cover.farmers, percent: cover.percent })}</p>
          {cover.withPlot > 0 ? (
            <a href={`/stock/lot/${lot.id}/places`} download className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-12 justify-self-start whitespace-normal")}>
              <Download aria-hidden />
              {tPlots("file")}
            </a>
          ) : null}
          <p className="text-sm text-muted-foreground">{tPlots("fileHint")}</p>
        </section>
      ) : null}
      {counts && (counts.length > 0 || lot.status !== "dispatched") ? (
        <section className="grid gap-3 rounded-md border bg-card p-3 print:hidden" aria-labelledby="counts">
          <div className="grid gap-1">
            <h2 id="counts" className="font-semibold">{tCount("title")}</h2>
            <p className="text-sm text-muted-foreground">{tCount("hint")}</p>
          </div>
          {counts.length > 0 ? (
            <ul className="divide-y border-y">
              {counts.map((c) => (
                <li key={c.id} className="grid gap-0.5 py-2">
                  <LotCountLine count={c} />
                  <p className="text-sm break-words text-muted-foreground">{[day(c.at), c.by, c.note].filter(Boolean).join(" · ")}</p>
                </li>
              ))}
            </ul>
          ) : null}
          {lot.status !== "dispatched" ? (
            <ActionForm clearOnDone action={countLotAction} submitLabel={tCount("save")} doneLabel={tCount("saved")} variant="outline" className="grid gap-3">
              <input type="hidden" name="lot" value={lot.id} />
              <div className="grid gap-2">
                <Label htmlFor="count-kg">{tCount("kg")}</Label>
                <Input id="count-kg" name="kg" inputMode="decimal" autoComplete="off" required className="num text-lg" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="count-note">{tCount("note")}</Label>
                <Input id="count-note" name="note" autoComplete="off" maxLength={200} />
              </div>
            </ActionForm>
          ) : null}
        </section>
      ) : null}
      {profile.role !== "staff" && lot.status !== "dispatched" ? (
        <Link href={`/proforma?lot=${lot.id}`} prefetch={false} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-12 justify-self-start bg-card whitespace-normal print:hidden")}>
          <FileText aria-hidden />
          {proformaStrings(locale).title}
        </Link>
      ) : null}
      {origin.farmers.length > 0 ? (
        <DeliveryNote business={tenant.name} lot={{ code: lot.code, grade: lot.grade, kg: formatKg(origin.kg) }} date={day(addisToday())} dispatchedTo={lot.dispatchedTo} kebeles={origin.kebeles.slice(0, 4).map((k) => k.kebele).join(", ") + (origin.kebeles.length > 4 ? " …" : "")} />
      ) : null}
    </div>
  );
}
