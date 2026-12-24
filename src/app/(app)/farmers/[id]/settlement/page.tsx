import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, Scale } from "lucide-react";
import { PaperLang } from "@/components/coffee/paper-lang";
import { PrintButton } from "@/components/coffee/print-button";
import { SettlementPaper } from "@/components/coffee/settlement-paper";
import { EmptyState } from "@/components/galmee/empty-state";
import { getPaperLocale } from "@/lib/paper-locale";
import { getFarmer, listSeasons } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ season?: string }> };

/** End-of-season settlement for one farmer: every weighing, advances, payments, bonus and what is left to pay. */
export default async function SettlementPage({ params, searchParams }: Props) {
  const { profile, tenant } = await getSession();
  if (profile.role === "staff") redirect("/");
  const id = idSchema.safeParse((await params).id).data;
  if (!id) notFound();
  const query = await searchParams;
  const [t, seasons, data] = await Promise.all([getTranslations("settlement"), listSeasons(), getFarmer(id)]);
  if (!data) notFound();
  const { farmer, lines } = data;
  const back = (
    <Link href={`/farmers/${farmer.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground print:hidden">
      <ChevronLeft className="size-4" aria-hidden />{t("back")}
    </Link>
  );

  if (seasons.length === 0) {
    return (
      <div className="grid gap-4">
        {back}
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <EmptyState icon={Scale} message={t("noSeason")} action={<Link href="/setup" className="font-semibold underline underline-offset-4">{t("goToSetup")}</Link>} />
      </div>
    );
  }

  const seasonId = idSchema.safeParse(query.season).data;
  const season = seasons.find((s) => s.id === seasonId) ?? seasons[0];
  const paperLang = await getPaperLocale();

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 print:hidden">
        {back}
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        {seasons.length > 1 ? (
          <nav aria-label={t("seasonPicker")} className="flex flex-wrap gap-2">
            {seasons.map((x) => (
              <Link
                key={x.id}
                href={`/farmers/${farmer.id}/settlement?season=${x.id}`}
                aria-current={x.id === season.id ? "page" : undefined}
                className="inline-flex min-h-11 items-center rounded-md border px-3 font-semibold aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
              >
                {x.name}
              </Link>
            ))}
          </nav>
        ) : null}
        <PaperLang lang={paperLang} />
        <PrintButton label={t("print")} />
      </div>

      <SettlementPaper business={tenant.name} farmer={farmer} lines={lines} season={season} lang={paperLang} />
    </div>
  );
}
