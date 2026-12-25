import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { addGradeAction, addPointAction, addSeasonAction, saveSeasonRulesAction, updateGradeAction, updatePointAction, updateSeasonAction } from "@/actions/coffee";
import { ActionForm } from "@/components/coffee/action-form";
import { SelectField } from "@/components/coffee/fields";
import { SeasonRuleFields } from "@/components/coffee/season-rule-fields";
import { SeasonFields } from "@/components/coffee/season-fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { formatBirr } from "@/lib/money";
import { subscriptionStrings } from "@/lib/galmee/billing-payments";
import { getSeasonRules, listGrades, listPoints, listSeasons } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

export default async function SetupPage() {
  const { profile } = await getSession();
  if (profile.role === "staff") redirect("/");
  const locale = (await getLocale()) as Locale;
  const [t, grades, seasons, points, rules] = await Promise.all([getTranslations("setup"), listGrades(), listSeasons(), listPoints(), getSeasonRules()]);
  const tTelegram = await getTranslations("telegram");

  return (
    <div className="grid gap-4">
      <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
      <Link href="/staff" className="inline-flex min-h-11 w-fit items-center rounded-md border bg-card px-4 text-sm font-semibold hover:bg-muted">
        {t("staffLink")}
      </Link>
      <Link href="/telegram" prefetch={false} className="inline-flex min-h-11 w-fit items-center rounded-md border bg-card px-4 text-sm font-semibold hover:bg-muted">
        {tTelegram("link")}
      </Link>
      <Link href="/subscription" prefetch={false} className="inline-flex min-h-11 w-fit items-center rounded-md border bg-card px-4 text-sm font-semibold hover:bg-muted">
        {subscriptionStrings(locale).title}
      </Link>
      <section className="grid gap-2">
        <h2 className="font-semibold">{t("grades")}</h2>
        <p className="text-sm text-muted-foreground">{t("gradesHint")}</p>
        {grades.length === 0 ? <p className="text-muted-foreground">{t("noGrades")}</p> : (
          <ul className="grid gap-2 md:grid-cols-2">
            {grades.map((g) => (
              <li key={g.id} className="rounded-md border bg-card p-3">
                <details>
                  <summary className="cursor-pointer">
                    <span className="num font-bold">{g.code}</span> <span className="font-semibold">{g.name}</span>
                    <span className="num block text-sm text-muted-foreground">{t("pricePerKg", { price: formatBirr(g.defaultPrice, locale) })}{g.active ? "" : ` · ${t("inactive")}`}</span>
                  </summary>
                  <ActionForm action={updateGradeAction} submitLabel={t("save")} doneLabel={t("saved")} className="mt-3 grid gap-3">
                    <input type="hidden" name="grade" value={g.id} />
                    <div className="grid gap-2"><Label htmlFor={`name-${g.id}`}>{t("name")}</Label><Input id={`name-${g.id}`} name="name" defaultValue={g.name} required maxLength={60} /></div>
                    <div className="grid gap-2"><Label htmlFor={`price-${g.id}`}>{t("price")}</Label><Input id={`price-${g.id}`} name="price" inputMode="decimal" defaultValue={g.defaultPrice} className="num" required /></div>
                    <SelectField id={`active-${g.id}`} name="active" label={t("status")} defaultValue={String(g.active)} options={[{ value: "true", label: t("active") }, { value: "false", label: t("inactive") }]} />
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3 rounded-md border bg-card p-3">
        <h2 className="font-semibold">{t("addGrade")}</h2>
        <ActionForm clearOnDone action={addGradeAction} submitLabel={t("addAction")} doneLabel={t("saved")} className="grid gap-3">
          <div className="grid gap-2"><Label htmlFor="code">{t("code")}</Label><Input id="code" name="code" required maxLength={6} placeholder="G1" /></div>
          <div className="grid gap-2"><Label htmlFor="name">{t("name")}</Label><Input id="name" name="name" required maxLength={60} /></div>
          <div className="grid gap-2"><Label htmlFor="price">{t("price")}</Label><Input id="price" name="price" inputMode="decimal" className="num" required /></div>
        </ActionForm>
      </section>
      <section className="grid gap-2" aria-labelledby="points">
        <h2 id="points" className="font-semibold">{t("points")}</h2>
        <p className="text-sm text-muted-foreground">{t("pointsHint")}</p>
        {points.length > 0 ? (
          <ul className="grid gap-2 md:grid-cols-2">
            {points.map((p) => (
              <li key={p.id} className="rounded-md border bg-card p-3">
                <details>
                  <summary className="cursor-pointer">
                    <span className="font-semibold break-words">{p.name}</span>
                    {p.active ? null : <span className="text-sm text-muted-foreground"> · {t("inactive")}</span>}
                  </summary>
                  <ActionForm action={updatePointAction} submitLabel={t("save")} doneLabel={t("saved")} className="mt-3 grid gap-3">
                    <input type="hidden" name="point" value={p.id} />
                    <div className="grid gap-2"><Label htmlFor={`point-${p.id}`}>{t("pointName")}</Label><Input id={`point-${p.id}`} name="name" defaultValue={p.name} required minLength={2} maxLength={60} /></div>
                    <SelectField id={`point-active-${p.id}`} name="active" label={t("status")} defaultValue={String(p.active)} options={[{ value: "true", label: t("active") }, { value: "false", label: t("inactive") }]} />
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        ) : null}
        <ActionForm clearOnDone action={addPointAction} submitLabel={t("addPoint")} doneLabel={t("saved")} className="grid gap-3 rounded-md border bg-card p-3">
          <div className="grid gap-2"><Label htmlFor="new-point">{t("pointName")}</Label><Input id="new-point" name="name" required minLength={2} maxLength={60} autoComplete="off" placeholder={t("pointExample")} /></div>
        </ActionForm>
      </section>
      <section className="grid gap-3 rounded-md border bg-card p-3" aria-labelledby="season-rules">
        <h2 id="season-rules" className="font-semibold">{t("rules")}</h2>
        <p className="text-sm text-muted-foreground">{t("rulesHint")}</p>
        <ActionForm action={saveSeasonRulesAction} submitLabel={t("save")} doneLabel={t("saved")} className="grid gap-4">
          <SeasonRuleFields rules={rules} />
        </ActionForm>
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">{t("seasons")}</h2>
        <p className="text-sm text-muted-foreground">{t("seasonsHint")}</p>
        {seasons.length === 0 ? <p className="text-muted-foreground">{t("noSeasons")}</p> : (
          <ul className="grid gap-2 md:grid-cols-2">
            {seasons.map((s) => (
              <li key={s.id} className="rounded-md border bg-card p-3">
                <details>
                  <summary className="cursor-pointer">
                    <span className="font-semibold">{s.name}</span>
                    <span className="num block text-sm text-muted-foreground">
                      {t("seasonRange", { from: formatEthiopianDate(s.startsOn, locale), to: formatEthiopianDate(s.endsOn, locale) })}
                    </span>
                    <span className="num block text-sm text-muted-foreground">
                      {t("seasonTerms", { bonus: formatBirr(s.bonus, locale), ceiling: formatBirr(s.ceiling, locale) })}
                    </span>
                  </summary>
                  <ActionForm action={updateSeasonAction} submitLabel={t("save")} doneLabel={t("saved")} className="mt-3 grid gap-3">
                    <input type="hidden" name="season" value={s.id} />
                    <SeasonFields prefix={s.id} season={s} />
                  </ActionForm>
                </details>
                <Link href={`/letters?season=${s.id}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
                  {t("printLetters")}
                </Link>
                <Link href={`/settlements?season=${s.id}`} className="ml-4 mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
                  {t("printSettlements")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3 rounded-md border bg-card p-3">
        <h2 className="font-semibold">{t("addSeason")}</h2>
        <ActionForm clearOnDone action={addSeasonAction} submitLabel={t("addSeasonAction")} doneLabel={t("saved")} className="grid gap-3">
          <SeasonFields prefix="new-season" />
        </ActionForm>
      </section>
    </div>
  );
}
