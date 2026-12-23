import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, HandCoins } from "lucide-react";
import { PayDay } from "@/components/coffee/pay-day";
import { PhoneQueue } from "@/components/coffee/phone-queue";
import { EmptyState } from "@/components/galmee/empty-state";
import { addisToday } from "@/lib/day";
import { listFarmersToPay } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** Pay day: everyone who is still owed for coffee, the cash to bring, a sheet to sign, and all payments recorded at once. */
export default async function PayDayPage() {
  const [t, farmers, { userId, tenant }] = await Promise.all([getTranslations("payDay"), listFarmersToPay(), getSession()]);
  const rows = farmers.filter((f) => f.active).map(({ id, no, name, kebele, due }) => ({ id, no, name, kebele, due }));
  const stopped = farmers.length - rows.length;
  return (
    <div className="grid max-w-2xl gap-4 print:max-w-none">
      <Link href="/farmers?show=to-pay" className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm text-muted-foreground print:hidden">
        <ChevronLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
      <div className="print:hidden">
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
      </div>
      <div className="empty:hidden print:hidden">
        <PhoneQueue owner={{ userId, tenantId: tenant.id }} />
      </div>
      {rows.length === 0 ? <EmptyState icon={HandCoins} message={t("nobody")} /> : <PayDay farmers={rows} business={tenant.name} today={addisToday()} />}
      {stopped > 0 ? <p className="text-sm text-muted-foreground print:hidden">{t("stopped", { count: stopped })}</p> : null}
    </div>
  );
}
