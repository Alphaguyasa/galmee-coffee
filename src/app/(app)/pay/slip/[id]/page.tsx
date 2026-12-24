import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PaperLang } from "@/components/coffee/paper-lang";
import { PaperSwitch, paperFromParam } from "@/components/coffee/paper-switch";
import { PrintButton } from "@/components/coffee/print-button";
import { SendText } from "@/components/galmee/send-text";
import { ReceiptPreview } from "@/components/galmee/receipt-preview";
import { buttonVariants } from "@/components/ui/button";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { farmerCardNumber } from "@/lib/galmee/farmer-card";
import { formatBirr } from "@/lib/money";
import { getPaperLocale } from "@/lib/paper-locale";
import { cn } from "@/lib/utils";
import { getSlip } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

/** Money given to a farmer on the 58 or 80 mm roll: a copy to hand over, or to have signed and keep. */
export default async function SlipPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paper?: string }> }) {
  const [{ id: idRaw }, { paper: paperParam }] = await Promise.all([params, searchParams]);
  const id = idSchema.safeParse(idRaw).data;
  if (!id) notFound();
  const paper = paperFromParam(paperParam);
  const [slip, { tenant }, screen, screenReceipt, screenLang, locale] = await Promise.all([
    getSlip(id), getSession(), getTranslations("slip"), getTranslations("receipt"), getLocale(), getPaperLocale(),
  ]);
  if (!slip) notFound();
  const [t, tReceipt, tMethods] = await Promise.all([
    getTranslations({ locale, namespace: "slip" }), getTranslations({ locale, namespace: "receipt" }), getTranslations({ locale, namespace: "methods" }),
  ]);
  const again = <Link href="/pay" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-card")}>{screen("next")}</Link>;
  if (slip.voided) {
    return (
      <div className="grid max-w-md justify-items-start gap-4">
        <h1 className="text-[1.5625rem] leading-tight font-bold">{screen(slip.kind === "payment" ? "titlePayment" : "titleAdvance")}</h1>
        <p role="alert" className="font-semibold text-destructive">{screen("voided")}</p>
        {again}
      </div>
    );
  }

  const balance = slip.due < 0 ? { label: t("owesNow"), amount: formatBirr(-slip.due, locale) } : { label: t("dueNow"), amount: formatBirr(slip.due, locale) };
  const text = [
    `${tenant.name}, ${formatEthiopianDate(slip.day, locale)}`,
    tReceipt("farmer", { name: slip.farmer }),
    `${t(slip.kind === "payment" ? "titlePayment" : "titleAdvance")}: ${formatBirr(slip.amount, locale)} (${tMethods(slip.method)})`,
    `${balance.label}: ${balance.amount}`,
    tReceipt("number", { no: id.slice(0, 8).toUpperCase() }),
  ].join("\n");

  return (
    <div className={cn("grid gap-4", paper === 80 ? "max-w-md" : "max-w-sm")}>
      <PaperSwitch href={`/pay/slip/${id}`} paper={paper} label={screenReceipt("paperWidth")} />
      <PaperLang lang={locale} />
      <div lang={locale}>
        <ReceiptPreview
          paper={paper}
          tenantName={tenant.name}
          title={t(slip.kind === "payment" ? "titlePayment" : "titleAdvance")}
          dateLabel={formatEthiopianDate(slip.day, locale)}
          details={[
            tReceipt("farmer", { name: slip.farmer }),
            `${farmerCardNumber(slip.farmerNo)}`,
            ...(slip.note ? [t("note", { note: slip.note })] : []),
            tReceipt("number", { no: id.slice(0, 8).toUpperCase() }),
          ]}
          lines={[{ name: t("paidWith", { method: tMethods(slip.method) }), qty: "", amount: "" }]}
          totals={[
            balance,
            { label: tReceipt("amount"), amount: formatBirr(slip.amount, locale) },
          ]}
          extra={<p className="mt-10 border-t border-black pt-1 text-center">{t("sign")}</p>}
          footer={tReceipt("footer")}
        />
      </div>
      <div className="flex flex-wrap gap-2 print:hidden">
        <PrintButton label={screen("print")} />
        {again}
      </div>
      <SendText phone={slip.phone} text={text} lang={screenLang} />
    </div>
  );
}
