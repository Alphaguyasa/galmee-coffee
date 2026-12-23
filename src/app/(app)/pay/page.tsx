import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MoneyForm } from "@/components/coffee/money-form";
import { buttonVariants } from "@/components/ui/button";
import { listActiveFarmers, listDues } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** Money handed to a farmer at the scale. Kept on the phone like Buy, so it opens with no network. */
export default async function PayPage({ searchParams }: { searchParams: Promise<{ farmer?: string | string[] }> }) {
  const [{ farmer: wanted }, t, farmers, dues, { userId, tenant }] = await Promise.all([
    searchParams,
    getTranslations("pay"),
    listActiveFarmers(),
    listDues(),
    getSession(),
  ]);
  const initial = farmers.find((f) => f.id === wanted);
  return (
    <div className="grid max-w-2xl gap-4">
      <div>
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
        <Link href="/pay/day" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">{t("payDay")}</Link>
      </div>
      {farmers.length === 0 ? (
        <div className="grid justify-items-start gap-3">
          <p className="text-muted-foreground">{t("needFarmers")}</p>
          <Link href="/farmers" className={buttonVariants({ variant: "outline" })}>{t("goFarmers")}</Link>
        </div>
      ) : (
        <MoneyForm key={initial?.id ?? "any"} farmers={farmers} initial={initial} dues={dues} owner={{ userId, tenantId: tenant.id }} />
      )}
    </div>
  );
}
