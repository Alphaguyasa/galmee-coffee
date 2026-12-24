import { getTranslations } from "next-intl/server";
import { countResult, type LotCount } from "@/lib/lot-count";
import { formatKg } from "@/lib/money";
import { cn } from "@/lib/utils";

/** "Weighed again: 98.25 kg, 2.25 kg (2.2%) less than in the book." */
export async function LotCountLine({ count, className }: { count: LotCount; className?: string }) {
  const t = await getTranslations("lotCount");
  const r = countResult(count);
  const key = r.missing > 0 ? "less" : r.missing < 0 ? "more" : "same";
  return <p className={cn("num text-sm", r.tooMuch && "font-semibold text-owed", className)}>{t(key, { kg: formatKg(count.kg), diff: formatKg(Math.abs(r.missing)), percent: r.percent })}</p>;
}
