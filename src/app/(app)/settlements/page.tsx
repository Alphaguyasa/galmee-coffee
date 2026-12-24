import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, Scale } from "lucide-react";
import { SelectField } from "@/components/coffee/fields";
import { PaperLang } from "@/components/coffee/paper-lang";
import { LinkSwitch } from "@/components/coffee/paper-switch";
import { PrintButton } from "@/components/coffee/print-button";
import { SettlementPaper } from "@/components/coffee/settlement-paper";
import { EmptyState } from "@/components/galmee/empty-state";
import { Button } from "@/components/ui/button";
import { getPaperLocale } from "@/lib/paper-locale";
import { needsSheet, part, SHEETS_PER_PART } from "@/lib/settlement-parts";
import { getFarmer, getSeasonLetters, listKebeles, listSeasons } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

/** End of the season: the settlement sheets of a whole kebele in one print job, one farmer to a page. */
export default async function SettlementsPage({ searchParams }: { searchParams: Promise<{ season?: string; kebele?: string; part?: string }> }) {
  const { profile, tenant } = await getSession();
  if (profile.role === "staff") redirect("/");
  const [query, lang, t, tCards, seasons, kebeles] = await Promise.all([searchParams, getPaperLocale(), getTranslations("settlement"), getTranslations("cards"), listSeasons(), listKebeles()]);
  const back = (
    <Link href="/setup" className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground print:hidden">
      <ChevronLeft className="size-4" aria-hidden />
      {t("toSetup")}
    </Link>
  );
  if (seasons.length === 0) {
    return (
      <div className="grid gap-4">
        {back}
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("allTitle")}</h1>
        <EmptyState icon={Scale} message={t("noSeason")} />
      </div>
    );
  }
  const seasonId = idSchema.safeParse(query.season).data;
  const season = seasons.find((s) => s.id === seasonId) ?? seasons[0];
  const kebele = kebeles.find((k) => k === query.kebele) ?? "";
  const wanted = needsSheet(await getSeasonLetters(season.id), kebele);
  const now = part(wanted, query.part);
  const sheets = (await Promise.all(now.rows.map((r) => getFarmer(r.farmerId)))).filter((f) => f !== null);
  const href = (n: number) => `/settlements?${new URLSearchParams({ season: season.id, ...(kebele ? { kebele } : {}), ...(n > 1 ? { part: String(n) } : {}) })}`;

  return (
    <div className="grid grid-cols-1 gap-4 print:block">
      <div className="grid gap-3 print:hidden">
        {back}
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("allTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("allHint")}</p>
        <form className="grid gap-3 rounded-md border bg-card p-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <SelectField name="season" label={t("seasonPicker")} defaultValue={season.id} options={seasons.map((s) => ({ value: s.id, label: s.name }))} />
          <SelectField name="kebele" label={tCards("kebele")} defaultValue={kebele} options={[{ value: "", label: tCards("allKebeles") }, ...kebeles.map((k) => ({ value: k, label: k }))]} />
          <Button type="submit" variant="outline">{tCards("show")}</Button>
        </form>
        {wanted.length > 0 ? (
          <>
            <p className="num text-sm">{t("allCount", { count: wanted.length })}</p>
            {now.parts > 1 ? <LinkSwitch label={t("parts", { size: SHEETS_PER_PART })} options={Array.from({ length: now.parts }, (_, i) => ({ href: href(i + 1), text: String(i + 1), current: i + 1 === now.part }))} /> : null}
            <PaperLang lang={lang} />
            <PrintButton label={t("print")} />
          </>
        ) : null}
      </div>
      {wanted.length === 0 ? (
        <EmptyState icon={Scale} message={t("allNone")} />
      ) : (
        <div className="grid gap-4 print:block">
          {sheets.map((f) => (
            <SettlementPaper key={f.farmer.id} business={tenant.name} farmer={f.farmer} lines={f.lines} season={season} lang={lang} />
          ))}
        </div>
      )}
    </div>
  );
}
