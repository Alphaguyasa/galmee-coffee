import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { MapPin } from "lucide-react";
import { closeLotAction, dispatchLotAction, recordLotSaleAction } from "@/actions/coffee";
import { ActionForm } from "@/components/coffee/action-form";
import { LotCountLine } from "@/components/coffee/lot-count-line";
import { LotPrice } from "@/components/coffee/lot-price";
import { Readout } from "@/components/coffee/readout";
import { BirrInput } from "@/components/galmee/birr-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { usualLoss } from "@/lib/lot-price";
import { saleSummary, weightDifference } from "@/lib/lot-sale";
import { formatBirr, formatKg } from "@/lib/money";
import { listLots, stockByGrade } from "@/server/dal/coffee";
import { latestLotCounts } from "@/server/dal/lot-counts";
import { getSession } from "@/server/dal/session";

function WeightNote({ difference, t }: { difference: number; t: Awaited<ReturnType<typeof getTranslations<"stock">>> }) {
  if (difference === 0) return null;
  return <p className="text-muted-foreground">{t(difference > 0 ? "weightLost" : "weightGained", { kg: formatKg(Math.abs(difference)) })}</p>;
}

const SENT_SHOWN = 30;

export default async function StockPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const { all } = await searchParams;
  const locale = (await getLocale()) as Locale;
  const [t, stock, lots, counts, { profile }] = await Promise.all([getTranslations("stock"), stockByGrade(), listLots(), latestLotCounts(), getSession()]);
  const canManage = profile.role !== "staff";
  const totalKg = stock.reduce((sum, s) => sum + s.kgOnHand, 0);
  const totalCost = stock.reduce((sum, s) => sum + s.costOnHand, 0);

  const sales = saleSummary(lots);
  const loss = usualLoss(lots);
  // What still needs somebody first: lots here, lots without a sale; then the finished ones, newest first.
  const waiting = lots.filter((l) => l.status !== "dispatched" || (canManage && !l.sale));
  const finished = lots.filter((l) => !waiting.includes(l));
  const shown = [...waiting, ...(all === "1" ? finished : finished.slice(0, SENT_SHOWN))];

  return (
    <div className="grid gap-4">
      <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
      <Readout label={t("onHand")} value={formatKg(totalKg)} unit="kg">{t("cost", { amount: formatBirr(totalCost, locale) })}</Readout>

      {stock.length === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {stock.map((s) => (
            <li key={s.gradeId} className="grid gap-1 rounded-md border bg-card p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate font-semibold">{s.name}</span>
                <span className="num text-xl font-bold whitespace-nowrap">{formatKg(s.kgOnHand)} kg</span>
              </div>
              <p className="num text-sm text-muted-foreground">{t("gradeLine", { amount: formatBirr(s.costOnHand, locale), sent: formatKg(s.kgDispatched) })}</p>
            </li>
          ))}
        </ul>
      )}

      <section className="grid gap-2">
        <h2 className="font-semibold">{t("lots")}</h2>
        {canManage && (sales.soldLots > 0 || sales.waiting > 0) ? (
          <div className="grid gap-1 rounded-md border bg-card p-3">
            {sales.soldLots > 0 ? (
              <>
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{t(sales.margin < 0 ? "lossTotal" : "marginTotal")}</span>
                  <span className="num text-xl font-bold whitespace-nowrap">{formatBirr(Math.abs(sales.margin), locale)}</span>
                </p>
                <p className="num text-sm text-muted-foreground">{t("salesLine", { count: sales.soldLots, amount: formatBirr(sales.soldAmount, locale) })}</p>
              </>
            ) : null}
            {sales.waiting > 0 ? <p className="text-sm font-semibold">{t("salesWaiting", { count: sales.waiting })}</p> : null}
          </div>
        ) : null}
        {lots.length === 0 ? (
          <p className="text-muted-foreground">{t("noLots")}</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {shown.map((lot) => (
              <li key={lot.id} className="grid content-start gap-2 rounded-md border bg-card p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="num font-bold">{lot.code}</span>
                  <span className="text-sm font-semibold">{t(`status_${lot.status}`)}</span>
                </div>
                <p className="num text-sm">{lot.grade} · {formatKg(lot.kg)} kg · {formatBirr(lot.amount, locale)}</p>
                <p className="num text-sm text-muted-foreground">
                  {t("lotLine", { date: formatEthiopianDate(lot.openedOn, locale), count: lot.purchases })}
                  {lot.dispatchedTo ? ` · ${t("sentTo", { to: lot.dispatchedTo })}` : ""}
                </p>
                {lot.purchases > 0 ? (
                  <Link href={`/stock/lot/${lot.id}`} prefetch={false} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-4">
                    <MapPin className="size-4 shrink-0" aria-hidden />
                    {t("origin")}
                    <span className="sr-only"> ({lot.code})</span>
                  </Link>
                ) : null}
                {lot.status !== "dispatched" && counts.has(lot.id) ? <LotCountLine count={counts.get(lot.id)!} /> : null}
                {canManage && lot.sale ? (
                  <div className="num grid gap-1 border-t pt-2 text-sm">
                    <p>{t("soldLine", { kg: formatKg(lot.sale.kg), amount: formatBirr(lot.sale.amount, locale), price: formatBirr(lot.sale.pricePerKg, locale) })}</p>
                    <p className="font-semibold">{t(lot.sale.margin < 0 ? "loss" : "margin", { amount: formatBirr(Math.abs(lot.sale.margin), locale) })}</p>
                    <WeightNote difference={weightDifference(lot.kg, lot.sale.kg)} t={t} />
                  </div>
                ) : null}
                {canManage && !lot.sale && lot.kg > 0 ? <LotPrice kg={lot.kg} paid={lot.amount} usualLoss={loss} /> : null}
                {canManage && lot.status === "dispatched" ? (
                  <details>
                    <summary className="cursor-pointer py-1 text-sm font-semibold">{t(lot.sale ? "correctSale" : "recordSale")}</summary>
                    <ActionForm action={recordLotSaleAction} submitLabel={t("saveSale")} doneLabel={t("saleSaved")} className="mt-2 grid gap-2">
                      <input type="hidden" name="lot" value={lot.id} />
                      <Label htmlFor={`kg-${lot.id}`}>{t("soldKg")}</Label>
                      <Input id={`kg-${lot.id}`} name="kg" inputMode="decimal" autoComplete="off" required className="num" defaultValue={lot.sale?.kg ?? lot.kg} />
                      <Label htmlFor={`amount-${lot.id}`}>{t("soldAmount")}</Label>
                      <BirrInput id={`amount-${lot.id}`} name="amount" required unitLabel={t("birr")} defaultValue={lot.sale?.amount} />
                    </ActionForm>
                  </details>
                ) : null}
                {canManage && lot.status !== "dispatched" ? (
                  <div className="grid gap-2">
                    {lot.status === "open" ? (
                      <ActionForm action={closeLotAction} submitLabel={t("close")} variant="outline">
                        <input type="hidden" name="lot" value={lot.id} />
                      </ActionForm>
                    ) : null}
                    {lot.purchases > 0 ? (
                      <details>
                        <summary className="cursor-pointer text-sm font-semibold">{t("dispatch")}</summary>
                        <ActionForm action={dispatchLotAction} submitLabel={t("dispatchAction")} className="mt-2 grid gap-2">
                          <input type="hidden" name="lot" value={lot.id} />
                          <Label htmlFor={`to-${lot.id}`}>{t("buyer")}</Label>
                          <Input id={`to-${lot.id}`} name="to" required maxLength={120} />
                        </ActionForm>
                      </details>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {shown.length < lots.length ? (
          <Link href="/stock?all=1" prefetch={false} scroll={false} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline underline-offset-4">{t("showAllLots", { count: lots.length })}</Link>
        ) : null}
      </section>
    </div>
  );
}
