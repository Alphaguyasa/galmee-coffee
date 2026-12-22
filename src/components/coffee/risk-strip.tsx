import { AlertTriangle, Clock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import type { RiskRow } from "@/lib/advance-risk";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { formatBirr } from "@/lib/money";
import { cn } from "@/lib/utils";

/** One farmer's advance position, shown above the give-money form so it is read before a new advance. */
export async function RiskStrip({ row, locale, quietDays }: { row: RiskRow; locale: Locale; quietDays: number }) {
  const t = await getTranslations("risk");
  const Icon = row.underwater ? AlertTriangle : Clock;
  return (
    <div
      className={cn(
        "grid gap-1 rounded-md border p-3 text-sm",
        row.underwater ? "border-urgent/40 bg-urgent/5" : "border-border bg-muted/40",
      )}
      role="note"
    >
      <p className={cn("flex items-center gap-2 font-semibold", row.underwater && "text-urgent")}>
        <Icon className="size-4 shrink-0" aria-hidden />
        {t("stripOwes", { amount: formatBirr(row.outstanding, locale) })}
      </p>
      <p className="num">
        {row.lastDelivery
          ? t("stripLast", { date: formatEthiopianDate(row.lastDelivery, locale, { withEra: false }), days: row.daysStale })
          : t("stripNone", { days: row.daysStale })}
      </p>
      <p className="num">{row.weeksToRecover === null ? t("paceUnknown") : t("pace", { weeks: row.weeksToRecover })}</p>
      {row.underwater ? <p className="font-semibold">{t("stripWarn", { days: quietDays })}</p> : null}
    </div>
  );
}
