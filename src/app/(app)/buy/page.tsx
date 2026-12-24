import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CheckCircle2 } from "lucide-react";
import { PurchaseForm } from "@/components/coffee/purchase-form";
import { SendText } from "@/components/galmee/send-text";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatBirr, formatKg } from "@/lib/money";
import { getPaperLocale } from "@/lib/paper-locale";
import { receiptText } from "@/lib/receipt-text";
import { dayPurchases, getReceipt, listActiveFarmers, listGrades, listPoints } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

export default async function BuyPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done: doneRaw } = await searchParams;
  const done = idSchema.safeParse(doneRaw).data;
  const today = addisToday();
  const locale = (await getLocale()) as Locale;
  const paperLang = await getPaperLocale();
  const [t, tReceipt, farmers, grades, points, receipt, todays, { profile, userId, tenant }] = await Promise.all([
    getTranslations("buy"),
    getTranslations({ locale: paperLang, namespace: "receipt" }),
    listActiveFarmers(),
    listGrades(true),
    listPoints(true),
    done ? getReceipt(done) : null,
    dayPurchases(today),
    getSession(),
  ]);

  return (
    <div className="grid gap-4">
      <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
      {receipt ? (
        <section role="status" className="grid gap-1 rounded-md border border-primary bg-accent p-3">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5 text-primary" aria-hidden />{t("recorded", { name: receipt.farmer })}</p>
          <p className="num text-sm">{formatKg(receipt.kg)} kg · {receipt.grade} · {t("lot", { code: receipt.lot })} · {formatBirr(receipt.amount, locale)}</p>
          <p className="num text-sm font-semibold">{receipt.due < 0 ? t("stillOwes", { amount: formatBirr(-receipt.due, locale) }) : t("nowDue", { amount: formatBirr(receipt.due, locale) })}</p>
          {receipt.due > 0 ? <Link href={`/pay?farmer=${receipt.farmerId}`} className={buttonVariants({ className: "mt-1 justify-self-start" })}>{t("payNow")}</Link> : null}
          <SendText phone={receipt.phone} text={receiptText(tenant.name, receipt, tReceipt, paperLang)} lang={locale} />
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href={`/buy/receipt/${done}`} className="text-sm font-semibold text-primary underline underline-offset-4">{t("printReceipt")}</Link>
            <Link href={`/farmers/${receipt.farmerId}`} className="text-sm font-semibold text-primary underline underline-offset-4">{t("seeStatement")}</Link>
          </div>
        </section>
      ) : null}
      {grades.length === 0 ? (
        <div className="grid justify-items-start gap-3">
          <p className="text-muted-foreground">{profile.role === "staff" ? t("needGradesStaff") : t("needGrades")}</p>
          {profile.role !== "staff" ? <Link href="/setup" className={buttonVariants({ variant: "outline" })}>{t("goSetup")}</Link> : null}
        </div>
      ) : farmers.length === 0 ? (
        <div className="grid justify-items-start gap-3">
          <p className="text-muted-foreground">{t("needFarmers")}</p>
          <Link href="/farmers" className={buttonVariants({ variant: "outline" })}>{t("goFarmers")}</Link>
        </div>
      ) : (
        <PurchaseForm key={done ?? "new"} farmers={farmers} grades={grades} points={points} todays={{ day: today, rows: todays.map(({ farmerId, grade, kg }) => ({ farmerId, grade, kg })) }} owner={{ userId, tenantId: tenant.id }} />
      )}
    </div>
  );
}
