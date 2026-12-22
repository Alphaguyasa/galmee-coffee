"use client";

import { useLocale, useTranslations } from "next-intl";
import { selectClass } from "@/components/coffee/fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import type { SeasonRules } from "@/lib/advance-risk";
import { ETHIOPIAN_MONTHS } from "@/lib/ethiopian-date";

/** First and last day of the usual season as Ethiopian month and day (no year), and the quiet days. */
export function SeasonRuleFields({ rules }: { rules: SeasonRules }) {
  const t = useTranslations("setup");
  const locale = useLocale() as Locale;
  const day = (part: "from" | "to", legend: string, month: number, dayOfMonth: number) => (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
        <select name={`${part}Month`} defaultValue={month} aria-label={`${legend}: ${t("month")}`} className={selectClass}>
          {ETHIOPIAN_MONTHS[locale].slice(0, 12).map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select name={`${part}Day`} defaultValue={dayOfMonth} aria-label={`${legend}: ${t("day")}`} className={selectClass}>
          {Array.from({ length: 30 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
  return (
    <>
      {day("from", t("seasonFrom"), rules.fromMonth, rules.fromDay)}
      {day("to", t("seasonTo"), rules.toMonth, rules.toDay)}
      <div className="grid gap-2">
        <Label htmlFor="quietDays">{t("quietDays")}</Label>
        <Input id="quietDays" name="quietDays" type="number" inputMode="numeric" min={3} max={60} defaultValue={rules.quietDays} className="num max-w-32" required />
      </div>
    </>
  );
}
