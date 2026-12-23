import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PaperSwitch, paperFromParam } from "@/components/coffee/paper-switch";
import { PrintButton } from "@/components/coffee/print-button";
import { TextToFarmer } from "@/components/coffee/text-to-farmer";
import { ReceiptPreview } from "@/components/galmee/receipt-preview";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { formatBirr, formatKg } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getReceipt } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

/** One weighing on the 58 or 80 mm roll, to hand to the farmer. */
export default async function PurchaseReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paper?: string }>;
}) {
  const [{ id: idRaw }, { paper: paperParam }] = await Promise.all([params, searchParams]);
  const id = idSchema.safeParse(idRaw).data;
  if (!id) notFound();
  const paper = paperFromParam(paperParam);
  const [receipt, { tenant }, t, locale] = await Promise.all([getReceipt(id), getSession(), getTranslations("receipt"), getLocale() as Promise<Locale>]);
  if (!receipt) notFound();
  const birr = (n: number) => formatBirr(n, locale);
  const next = <Link href="/buy" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card")}>{t("next")}</Link>;
  if (receipt.voided) {
    return (
      <div className="grid max-w-md justify-items-start gap-4">
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <p role="alert" className="font-semibold text-destructive">{t("voided")}</p>
        {next}
      </div>
    );
  }
  const balance = receipt.due < 0 ? { label: t("stillOwes"), amount: birr(-receipt.due) } : { label: t("nowDue"), amount: birr(receipt.due) };
  const text = [
    `${tenant.name}, ${formatEthiopianDate(receipt.day, locale)}`,
    t("farmer", { name: receipt.farmer }),
    `${receipt.grade}: ${formatKg(receipt.kg)} kg × ${birr(receipt.price)} = ${birr(receipt.amount)}`,
    `${balance.label}: ${balance.amount}`,
    t("number", { no: id.slice(0, 8).toUpperCase() }),
  ].join("\n");

  return (
    <div className={cn("grid gap-4", paper === 80 ? "max-w-md" : "max-w-sm")}>
      <PaperSwitch href={`/buy/receipt/${id}`} paper={paper} label={t("paperWidth")} />
      <ReceiptPreview
        paper={paper}
        tenantName={tenant.name}
        title={t("title")}
        dateLabel={formatEthiopianDate(receipt.day, locale)}
        details={[
          t("farmer", { name: receipt.farmer }),
          t("lot", { code: receipt.lot }),
          ...(receipt.moisture ? [t("moisture", { note: receipt.moisture })] : []),
          t("number", { no: id.slice(0, 8).toUpperCase() }),
        ]}
        lines={[
          { name: receipt.grade, qty: "", amount: birr(receipt.amount) },
          { name: `${formatKg(receipt.kg)} kg × ${birr(receipt.price)}`, qty: "", amount: "" },
        ]}
        totals={[
          { label: t("amount"), amount: birr(receipt.amount) },
          balance,
        ]}
        footer={t("footer")}
      />
      <div className="flex flex-wrap gap-2 print:hidden">
        <PrintButton label={t("print")} />
        {next}
      </div>
      <TextToFarmer phone={receipt.phone} text={text} lang={locale} smsLabel={t("sms")} shareLabel={t("share")} />
    </div>
  );
}
