import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, Scale } from "lucide-react";
import { creditBonusAction } from "@/actions/bonus";
import { ActionForm } from "@/components/coffee/action-form";
import { SelectField } from "@/components/coffee/fields";
import { PaperLang } from "@/components/coffee/paper-lang";
import { LinkSwitch } from "@/components/coffee/paper-switch";
import { PrintButton } from "@/components/coffee/print-button";
import { SettlementPaper } from "@/components/coffee/settlement-paper";
import { EmptyState } from "@/components/galmee/empty-state";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatBirr } from "@/lib/money";
import { getPaperLocale } from "@/lib/paper-locale";
import { needsSheet, part, SHEETS_PER_PART } from "@/lib/settlement-parts";
import { creditedBonuses } from "@/server/dal/bonus";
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
  const [letters, credited, locale] = await Promise.all([getSeasonLetters(season.id), creditedBonuses(season.id), getLocale() as Promise<Locale>]);
  const wanted = needsSheet(letters, kebele);
  const birr = (n: number) => formatBirr(n, locale);
  const cents = (list: number[]) => list.reduce((n, x) => n + Math.round(x * 100), 0) / 100;
  const without = credited ? letters.filter((l) => l.bonus > 0 && !credited.has(l.farmerId)) : [];
  const over = season.endsOn < addisToday();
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
        {credited && season.bonus > 0 ? (
          <section className="grid gap-2 rounded-md border bg-card p-3" aria-labelledby="bonus">
            <h2 id="bonus" className="font-semibold">{t("bonusTitle")}</h2>
            {credited.size > 0 ? <p className="num text-sm">{t("bonusOn", { count: credited.size, amount: birr(cents([...credited.values()])) })}</p> : null}
            {!over ? <p className="text-sm text-muted-foreground">{t("bonusWait")}</p> : null}
            {over && without.length > 0 ? (
              <>
                <p className="num text-sm">{t("bonusOff", { count: without.length, amount: birr(cents(without.map((l) => l.bonus))) })}</p>
                <p className="text-sm text-muted-foreground">{t("bonusHint")}</p>
                <ActionForm action={creditBonusAction} submitLabel={t("bonusSave")}>
                  <input type="hidden" name="season" value={season.id} />
                  <label className="flex min-h-12 cursor-pointer items-center gap-3">
                    <input type="checkbox" required className="size-5 shrink-0 accent-primary" />
                    <span className="num">{t("bonusRate", { rate: birr(season.bonus) })}</span>
                  </label>
                </ActionForm>
              </>
            ) : null}
            {credited.size > 0 ? (
              <Link href="/pay/day" className="inline-flex min-h-11 items-center justify-self-start text-sm font-semibold text-primary underline underline-offset-4">
                {t("bonusPay")}
              </Link>
            ) : null}
          </section>
        ) : null}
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
