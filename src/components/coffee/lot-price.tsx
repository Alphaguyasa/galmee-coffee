"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { reckonPrice } from "@/lib/lot-price";
import { formatBirr, formatKg } from "@/lib/money";
import { cn } from "@/lib/utils";

const read = (typed: string): number | null => {
  const s = typed.trim().replace(",", ".");
  return /^\d{1,9}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
};

/** While a buyer is on the phone: the lowest price for this lot, and what is left at his. Nothing of it is saved. */
export function LotPrice({ kg, paid, usualLoss }: { kg: number; paid: number; usualLoss: number | null }) {
  const t = useTranslations("lotPrice");
  const locale = useLocale() as Locale;
  const id = useId();
  const [offer, setOffer] = useState("");
  const [costs, setCosts] = useState("");
  const [loss, setLoss] = useState(usualLoss ? String(usualLoss) : "");
  const answer = reckonPrice({ kg, paid, costs: read(costs) ?? 0, lossPercent: read(loss) ?? 0, offer: read(offer) });
  const birr = (n: number) => formatBirr(n, locale);

  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">{t("title")}</summary>
      <div className="mt-1 grid gap-3">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-offer`}>{t("offer")}</Label>
          <Input id={`${id}-offer`} inputMode="decimal" autoComplete="off" value={offer} onChange={(e) => setOffer(e.target.value)} className="num text-lg" />
        </div>
        <div className="grid grid-cols-2 items-end gap-3">
          <div className="grid gap-2">
            <Label htmlFor={`${id}-costs`}>{t("costs")}</Label>
            <Input id={`${id}-costs`} inputMode="decimal" autoComplete="off" placeholder="0" value={costs} onChange={(e) => setCosts(e.target.value)} className="num" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-loss`}>{t("loss")}</Label>
            <Input id={`${id}-loss`} inputMode="decimal" autoComplete="off" placeholder="0" value={loss} onChange={(e) => setLoss(e.target.value)} className="num" />
          </div>
        </div>
        {usualLoss ? <p className="num text-sm text-muted-foreground">{t("usualLoss", { percent: usualLoss })}</p> : null}
        <div aria-live="polite" className="num grid gap-1 border-t pt-2 empty:hidden">
          {answer ? (
            <>
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span>{t("lowest")}</span>
                <strong className="text-lg">{birr(answer.breakEven)}</strong>
              </p>
              {answer.margin === null ? null : (
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span>{t(answer.margin < 0 ? "wouldLose" : "wouldEarn", { kg: formatKg(answer.sellKg) })}</span>
                  <strong className={cn("text-lg", answer.margin < 0 ? "text-owed" : "text-money-in")}>{birr(Math.abs(answer.margin))}</strong>
                </p>
              )}
            </>
          ) : null}
        </div>
      </div>
    </details>
  );
}
