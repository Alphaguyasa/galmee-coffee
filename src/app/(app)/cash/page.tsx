import Link from "next/link";
import { HandCoins } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { recordCashAction, voidCashAction } from "@/actions/coffee";
import { ActionForm } from "@/components/coffee/action-form";
import { SelectField } from "@/components/coffee/fields";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { cashNeed } from "@/lib/cash-need";
import { addisTime, addisToday } from "@/lib/day";
import { shiftDay } from "@/lib/galmee/eth-calendar";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { moveStrings } from "@/lib/galmee/cash-moves";
import { formatBirr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { exportMoney, getToPay } from "@/server/dal/coffee";
import { listCashHeld, listCashMoves } from "@/server/dal/clerk-cash";
import { getSession } from "@/server/dal/session";
import { getStaffOverview } from "@/server/dal/staff";
import { CASH_KINDS } from "@/server/validation";

/** Cash in the hands of the people at the scales: given, paid to farmers, brought back, and what should be left. */
export default async function CashPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const { all } = await searchParams;
  const [{ profile }, held] = await Promise.all([getSession(), listCashHeld()]);
  const canManage = profile.role !== "staff";
  const [t, locale, { moves, more }, staff] = await Promise.all([
    getTranslations("cash"), getLocale() as Promise<Locale>, listCashMoves(all === "1"), canManage ? getStaffOverview() : null,
  ]);
  const people = staff?.members ?? [];
  const today = addisToday();
  // Three weeks are enough for five buying days, also when the scale is open only on market days.
  const [need, owed] = canManage ? await Promise.all([exportMoney(shiftDay(today, -21), today).then((rows) => cashNeed(rows, today)), getToPay()]) : [null, null];
  const inHand = held.reduce((cents, h) => cents + Math.max(0, Math.round(h.held * 100)), 0) / 100;
  const names = new Map([...people.map((p) => [p.user_id, p.full_name] as const), ...held.map((h) => [h.userId, h.name] as const)]);

  return (
    <div className="grid max-w-2xl gap-5">
      <div className="grid gap-1">
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t(canManage ? "title" : "myTitle")}</h1>
        {canManage ? <p className="text-sm text-muted-foreground">{t("intro")}</p> : null}
      </div>

      {canManage ? (
        <Link href="/money-out" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-12 justify-self-start bg-card whitespace-normal")}>
          <HandCoins aria-hidden />
          {moveStrings(locale).link}
        </Link>
      ) : null}

      {need ? (
        <section className="grid gap-2 rounded-md border bg-card p-3" aria-labelledby="need">
          <h2 id="need" className="font-semibold">{t("needTitle")}</h2>
          <dl className="num grid gap-1">
            {([["needUsual", need.usual], ["needMost", need.most], ...(owed && owed.amount > 0 ? [["needOwed", owed.amount] as const] : []), ["needInHand", inHand]] as const).map(([key, amount]) => (
              <div key={key} className="flex items-baseline justify-between gap-3">
                <dt>{t(key)}</dt>
                <dd className="font-bold whitespace-nowrap">{formatBirr(amount, locale)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">{t("needHint", { count: need.days })}</p>
        </section>
      ) : null}

      {held.length === 0 ? <p className="text-muted-foreground">{t("none")}</p> : (
        <ul className="grid gap-2">
          {held.map((h) => (
            <li key={h.userId} className="grid gap-1 rounded-md border bg-card p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="min-w-0 font-semibold break-words">{h.name}{h.active ? "" : ` · ${t("inactive")}`}</span>
                <span className={cn("num text-xl font-bold whitespace-nowrap", h.held < 0 && "text-owed")}>{formatBirr(Math.abs(h.held), locale)}</span>
              </div>
              <p className={cn("text-sm", h.held < 0 && "font-semibold text-owed")}>{t(h.held < 0 ? "over" : "held")}</p>
              <p className="num text-sm text-muted-foreground">{t("formula", { given: formatBirr(h.given, locale), paid: formatBirr(h.paid, locale), returned: formatBirr(h.returned, locale) })}</p>
            </li>
          ))}
        </ul>
      )}

      {canManage ? (
        <section className="grid gap-3 rounded-md border bg-card p-3" aria-labelledby="record">
          <h2 id="record" className="font-semibold">{t("record")}</h2>
          <ActionForm clearOnDone action={recordCashAction} submitLabel={t("save")} doneLabel={t("saved")} className="grid gap-3">
            <SelectField name="user" label={t("person")} options={people.map((p) => ({ value: p.user_id, label: p.active ? p.full_name : `${p.full_name} · ${t("inactive")}` }))} />
            <SelectField name="kind" label={t("kind")} options={CASH_KINDS.map((k) => ({ value: k, label: t(k) }))} />
            <div className="grid gap-2"><Label htmlFor="amount">{t("amount")}</Label><Input id="amount" name="amount" inputMode="decimal" autoComplete="off" className="num text-lg" required /></div>
            <div className="grid gap-2"><Label htmlFor="note">{t("note")}</Label><Input id="note" name="note" maxLength={300} /></div>
          </ActionForm>
        </section>
      ) : null}

      {moves.length > 0 ? (
        <section className="grid gap-2" aria-labelledby="moves">
          <h2 id="moves" className="font-semibold">{t("moves")}</h2>
          <ul className="divide-y rounded-md border bg-card">
            {moves.map((m) => (
              <li key={m.id} className={cn("grid gap-1 px-3 py-2", m.voidReason && "bg-muted/50")}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cn("min-w-0 font-semibold break-words", m.voidReason && "line-through")}>{names.get(m.userId) ?? "—"}</span>
                  <span className={cn("num font-semibold whitespace-nowrap", m.voidReason && "line-through")}>{formatBirr(m.amount, locale)}</span>
                </div>
                <p className="num text-sm text-muted-foreground">
                  {t(m.kind)} · {formatEthiopianDate(addisToday(new Date(m.at)), locale)} {addisTime(m.at)}{m.note ? ` · ${m.note}` : ""}
                </p>
                {m.voidReason ? <p className="text-sm">{t("voided", { reason: m.voidReason })}</p> : null}
                {canManage && !m.voidReason ? (
                  <details>
                    <summary className="cursor-pointer py-1 text-sm text-muted-foreground">{t("void")}</summary>
                    <ActionForm action={voidCashAction} submitLabel={t("voidAction")} variant="destructive" className="mt-2 grid gap-2">
                      <input type="hidden" name="id" value={m.id} />
                      <Label htmlFor={`reason-${m.id}`}>{t("reason")}</Label>
                      <Input id={`reason-${m.id}`} name="reason" required maxLength={300} />
                    </ActionForm>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
          {more ? <Link href="/cash?all=1" scroll={false} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline underline-offset-4">{t("showAll")}</Link> : null}
        </section>
      ) : null}
    </div>
  );
}
