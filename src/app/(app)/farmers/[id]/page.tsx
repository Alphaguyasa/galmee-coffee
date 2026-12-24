import { addPlotAction, removePlotAction } from "@/actions/plots";
import { PlotPlace } from "@/components/coffee/plot-place";
import { PaperLang } from "@/components/coffee/paper-lang";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, IdCard, Mail, Scale } from "lucide-react";
import { issueCardAction, updateFarmerAction, voidEntryAction } from "@/actions/coffee";
import { ActionForm } from "@/components/coffee/action-form";
import { MoneyForm } from "@/components/coffee/money-form";
import { SelectField } from "@/components/coffee/fields";
import { Readout } from "@/components/coffee/readout";
import { SendText } from "@/components/galmee/send-text";
import { RiskStrip } from "@/components/coffee/risk-strip";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { placeText } from "@/lib/plots";
import { getPaperLocale } from "@/lib/paper-locale";
import { accountSince } from "@/lib/account-text";
import { farmerRisk, seasonWindow } from "@/lib/advance-risk";
import { addisToday } from "@/lib/day";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { farmerCardNumber } from "@/lib/galmee/farmer-card";
import { formatBirr, formatKg } from "@/lib/money";
import { getFarmer, getFarmerCard, listSeasons, getSeasonRules } from "@/server/dal/coffee";
import { listPlots } from "@/server/dal/plots";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

export default async function FarmerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idRaw } = await params;
  const id = idSchema.safeParse(idRaw).data;
  if (!id) notFound();
  const locale = (await getLocale()) as Locale;
  const [t, tPay, tMethods, tCards, data, card, { profile, userId, tenant }, seasons, rules] = await Promise.all([getTranslations("statement"), getTranslations("pay"), getTranslations("methods"), getTranslations("cards"), getFarmer(id), getFarmerCard(id), getSession(), listSeasons(), getSeasonRules()]);
  if (!data) notFound();
  const { farmer, balance, lines } = data;
  const today = addisToday();
  const opened = seasons.map((s) => s.opensOn).filter((d) => d <= today).sort().at(-1) ?? null;
  const season = seasonWindow(today, opened, rules);
  const risk = farmerRisk({
    farmer: { id: farmer.id, no: farmer.no, name: farmer.name, kebele: farmer.kebele, due: balance.due },
    lines,
    today,
    window: season,
    stallDays: rules.quietDays,
  });
  const canManage = profile.role !== "staff";
  const newestFirst = [...lines].reverse();
  // The account as a text. Off season it is what reminds a farmer of an open loan, or that money waits for him.
  const sums = accountSince(lines, season.from);
  const [plots, tPlots, paperLang] = await Promise.all([listPlots([farmer.id]), getTranslations("plots"), getPaperLocale()]);
  const p = await getTranslations({ locale: paperLang, namespace: "statement" });
  const account = [
    `${tenant.name}, ${formatEthiopianDate(today, paperLang)}`,
    p("textFarmer", { name: farmer.name, number: farmerCardNumber(farmer.no) ?? "" }),
    sums.weighings > 0 ? p("textCoffee", { from: formatEthiopianDate(season.from, paperLang), kg: formatKg(sums.kg), amount: formatBirr(sums.bought, paperLang) }) : null,
    sums.advanced > 0 ? `${p("kindAdvance")}: ${formatBirr(sums.advanced, paperLang)}` : null,
    sums.paid > 0 ? `${p("kindPayment")}: ${formatBirr(sums.paid, paperLang)}` : null,
    balance.due === 0 ? p("textSettled") : p(balance.due < 0 ? "textOwes" : "textDue", { amount: formatBirr(Math.abs(balance.due), paperLang) }),
  ]
    .filter((l) => l !== null)
    .join("\n");

  return (
    <div className="grid gap-4 print:gap-2">
      <Link href="/farmers" className="inline-flex items-center gap-1 text-sm text-muted-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden />{t("back")}</Link>
      <div>
        <h1 className="text-[1.5625rem] leading-tight font-bold">{farmer.name}</h1>
        <p className="num text-sm text-muted-foreground">{farmerCardNumber(farmer.no)} · {farmer.kebele}{farmer.phone ? ` · ${farmer.phone}` : ""}{farmer.active ? "" : ` · ${t("inactive")}`}</p>
      </div>

      <Readout label={balance.due < 0 ? t("farmerOwes") : t("paymentDue")} value={formatBirr(Math.abs(balance.due), locale)}>
        {t("formula", { kg: formatKg(balance.kg), bought: formatBirr(balance.bought, locale), advanced: formatBirr(balance.advanced, locale), paid: formatBirr(balance.paid, locale) })}
      </Readout>

      {lines.length > 0 ? (
        <details className="rounded-md border bg-card px-3 print:hidden">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">{t("textTitle")}</summary>
          <div className="border-t pt-3"><PaperLang lang={paperLang} /></div>
          <p lang={paperLang} className="pt-3 text-sm break-words whitespace-pre-line text-muted-foreground">{account}</p>
          <SendText phone={farmer.phone} text={account} lang={locale} />
        </details>
      ) : null}

      <section className="grid gap-3 rounded-md border bg-card p-3 print:hidden">
        <h2 className="font-semibold">{t("giveMoney")}</h2>
        {risk ? <RiskStrip row={risk} locale={locale} quietDays={rules.quietDays} /> : null}
        <MoneyForm
          fixed={{ id: farmer.id, no: farmer.no, name: farmer.name, kebele: farmer.kebele, phone: farmer.phone }}
          dues={{ [farmer.id]: balance.due }}
          owner={{ userId, tenantId: tenant.id }}
        />
      </section>

      {plots ? (
        <details className="rounded-md border bg-card px-3 print:hidden">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 font-semibold">
            <span>{tPlots("title")}</span>
            <span className="num text-sm font-normal text-muted-foreground">{plots.length > 0 ? tPlots("count", { count: plots.length }) : tPlots("none")}</span>
          </summary>
          <div className="grid gap-3 border-t py-3">
            <p className="text-sm text-muted-foreground">{tPlots("hint")}</p>
            {plots.length > 0 ? (
              <ul className="divide-y border-y">
                {plots.map((x) => (
                  <li key={x.id} className="grid gap-1 py-2">
                    <span className="font-medium break-words">{[x.name, x.hectares === null ? null : tPlots("size", { ha: formatKg(x.hectares) })].filter(Boolean).join(" · ") || tPlots("field")}</span>
                    <a href={`https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lng}#map=16/${x.lat}/${x.lng}`} target="_blank" rel="noopener noreferrer" className="num inline-flex min-h-11 w-fit items-center text-sm text-primary underline underline-offset-4">
                      {placeText(x)}
                    </a>
                    {canManage ? (
                      <ActionForm action={removePlotAction} submitLabel={tPlots("remove")} variant="outline">
                        <input type="hidden" name="farmer" value={farmer.id} />
                        <input type="hidden" name="plot" value={x.id} />
                      </ActionForm>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            <ActionForm clearOnDone action={addPlotAction} submitLabel={tPlots("save")} doneLabel={tPlots("saved")} className="grid gap-3">
              <input type="hidden" name="farmer" value={farmer.id} />
              <PlotPlace />
              <div className="grid gap-2"><Label htmlFor="plot-ha">{tPlots("hectares")}</Label><Input id="plot-ha" name="hectares" inputMode="decimal" autoComplete="off" className="num" aria-describedby="plot-ha-hint" /></div>
              <p id="plot-ha-hint" className="-mt-1 text-sm text-muted-foreground">{tPlots("hectaresHint")}</p>
              <div className="grid gap-2"><Label htmlFor="plot-name">{tPlots("name")}</Label><Input id="plot-name" name="name" autoComplete="off" maxLength={60} /></div>
            </ActionForm>
          </div>
        </details>
      ) : null}

      <section className="grid gap-2">
        <h2 className="font-semibold">{t("lines")}</h2>
        {newestFirst.length === 0 ? (
          <p className="text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y rounded-md border bg-card">
            {newestFirst.map((l) => {
              const title = l.entry === "purchase" ? l.label : t(l.entry === "advance" ? "kindAdvance" : "kindPayment");
              return (
                <li key={l.id} className={`grid gap-1 px-3 py-2 ${l.voided ? "bg-muted/50" : ""}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`min-w-0 font-semibold ${l.voided ? "line-through" : ""}`}>{title}</span>
                    <span className={`num shrink-0 font-semibold ${l.voided ? "line-through" : ""}`}>
                      {l.entry === "purchase" ? `+${formatBirr(l.credit, locale)}` : `−${formatBirr(l.debit, locale)}`}
                    </span>
                  </div>
                  <div className="num flex items-baseline justify-between gap-2 text-sm text-muted-foreground">
                    <span className="min-w-0">
                      {formatEthiopianDate(l.day, locale)}
                      {l.kg !== null && l.price !== null ? ` · ${formatKg(l.kg)} kg × ${formatBirr(l.price, locale)}` : ""}
                      {l.method ? ` · ${tMethods(l.method)}` : ""}
                      {l.moisture ? ` · ${l.moisture}` : ""}
                      {l.entry !== "purchase" && l.label ? ` · ${l.label}` : ""}
                    </span>
                    <span className="shrink-0">{l.voided ? t("voided") : formatBirr(l.balance, locale)}</span>
                  </div>
                  {l.voided && l.voidReason ? <p className="text-sm">{t("voidedBecause", { reason: l.voidReason })}</p> : null}
                  {l.entry !== "purchase" && !l.voided ? (
                    <Link href={`/pay/slip/${l.id}`} prefetch={false} className="justify-self-start py-1 text-sm text-primary underline underline-offset-4 print:hidden">{tPay("printSlip")}</Link>
                  ) : null}
                  {canManage && !l.voided ? (
                    <details className="print:hidden">
                      <summary className="cursor-pointer text-sm text-muted-foreground">{t("void")}</summary>
                      <ActionForm action={voidEntryAction} submitLabel={t("voidAction")} doneLabel={t("voidDone")} variant="destructive" className="mt-2 grid gap-2">
                        <input type="hidden" name="id" value={l.id} />
                        <input type="hidden" name="farmer" value={farmer.id} />
                        <input type="hidden" name="entry" value={l.entry} />
                        <Label htmlFor={`reason-${l.id}`}>{t("voidReason")}</Label>
                        <Input id={`reason-${l.id}`} name="reason" required maxLength={300} />
                      </ActionForm>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {farmer.active ? (
        <section className="grid gap-3 rounded-md border bg-card p-3 print:hidden">
          <div>
            <h2 className="flex items-center gap-2 font-semibold"><IdCard className="size-5" aria-hidden />{tCards("cardTitle")}</h2>
            <p className="num text-sm text-muted-foreground">
              {card?.code && card.issuedAt ? tCards("issued", { number: farmerCardNumber(farmer.no) ?? "", date: formatEthiopianDate(addisToday(new Date(card.issuedAt)), locale) }) : tCards("noCard")}
            </p>
          </div>
          {card?.code ? (
            <Link href={`/farmers/${farmer.id}/card`} className={buttonVariants({ variant: "outline" })}>{tCards("print")}</Link>
          ) : (
            <ActionForm action={issueCardAction} submitLabel={tCards("make")} variant="outline">
              <input type="hidden" name="farmer" value={farmer.id} />
            </ActionForm>
          )}
          {card?.code && canManage ? (
            <details>
              <summary className="cursor-pointer py-1 text-sm font-semibold">{tCards("replace")}</summary>
              <p className="mt-2 text-sm">{tCards("replaceWarning")}</p>
              <ActionForm action={issueCardAction} submitLabel={tCards("replaceAction")} variant="destructive" className="mt-2 grid gap-2">
                <input type="hidden" name="farmer" value={farmer.id} />
              </ActionForm>
            </details>
          ) : null}
        </section>
      ) : null}

      {canManage ? (
        <Link href={`/letters?farmer=${farmer.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-md border bg-card px-3 font-semibold print:hidden">
          <Mail className="size-5" aria-hidden />{t("seasonLetter")}
        </Link>
      ) : null}

      {canManage ? (
        <Link href={`/farmers/${farmer.id}/settlement`} className="inline-flex min-h-11 items-center gap-2 rounded-md border bg-card px-3 font-semibold print:hidden">
          <Scale className="size-5" aria-hidden />{t("settlement")}
        </Link>
      ) : null}

      {canManage ? (
        <details className="rounded-md border bg-card p-3 print:hidden">
          <summary className="cursor-pointer font-semibold">{t("edit")}</summary>
          <ActionForm action={updateFarmerAction} submitLabel={t("save")} doneLabel={t("saved")} className="mt-3 grid gap-3">
            <input type="hidden" name="farmer" value={farmer.id} />
            <div className="grid gap-2"><Label htmlFor="name">{t("name")}</Label><Input id="name" name="name" defaultValue={farmer.name} required maxLength={120} /></div>
            <div className="grid gap-2"><Label htmlFor="kebele">{t("kebele")}</Label><Input id="kebele" name="kebele" defaultValue={farmer.kebele} required maxLength={80} /></div>
            <div className="grid gap-2"><Label htmlFor="phone">{t("phone")}</Label><Input id="phone" name="phone" type="tel" defaultValue={farmer.phone ?? ""} maxLength={20} /></div>
            <SelectField name="active" label={t("status")} defaultValue={String(farmer.active)} options={[{ value: "true", label: t("active") }, { value: "false", label: t("inactive") }]} />
          </ActionForm>
        </details>
      ) : null}
    </div>
  );
}
