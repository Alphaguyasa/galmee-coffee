"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, CloudOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useBilling } from "@/lib/galmee/use-billing";
import { payDayAction } from "@/actions/pay-day";
import { selectClass } from "@/components/coffee/fields";
import { QueuePanel } from "@/components/coffee/queue-panel";
import { usePurchaseQueue } from "@/components/coffee/use-purchase-queue";
import { PrintButton } from "@/components/coffee/print-button";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { formatEthiopianDate } from "@/lib/ethiopian-date";
import { farmerCardNumber } from "@/lib/galmee/farmer-card";
import { isConnectionLoss, isOldPage } from "@/lib/galmee/steady";
import { formatBirr } from "@/lib/money";
import { waitingDue, type QueueOwner } from "@/lib/offline/purchase-queue";
import { batches, notesFor, sumBirr, type PayRow } from "@/lib/pay-day";

const METHODS = ["cash", "telebirr", "cbe_birr", "bank"] as const;
type Outcome = "paid" | "waiting" | { error: string };

/**
 * The rows stay as they were when the page opened, with what became of each: recorded payments leave the server's list, but
 * the clerk must see who was paid. Every farmer has one payment reference for the life of the page. Without a connection,
 * or when it breaks on the way, the rest waits on the phone under the same references: nobody is paid twice.
 */
export function PayDay({ farmers, business, today, owner }: { farmers: PayRow[]; business: string; today: string; owner: QueueOwner }) {
  const t = useTranslations("payDay");
  const tErr = useTranslations("errors");
  const tMethods = useTranslations("methods");
  const locale = useLocale() as Locale;
  const queue = usePurchaseQueue(owner);
  const [opened] = useState(farmers);
  const [refs] = useState(() => new Map(farmers.map((f) => [f.id, crypto.randomUUID()])));
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [kebele, setKebele] = useState("");
  const [method, setMethod] = useState<string>("cash");
  const [done, setDone] = useState<ReadonlyMap<string, Outcome>>(new Map());
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const { locked } = useBilling();

  const isPaid = (id: string) => done.get(id) === "paid" || done.get(id) === "waiting";
  // Coffee and money still waiting on this phone count too, until the row itself is settled.
  const rows = opened.flatMap((r) => {
    if (isPaid(r.id)) return [r];
    const due = Math.round((r.due + waitingDue(queue.rows, r.id)) * 100) / 100;
    return due > 0 ? [{ ...r, due }] : [];
  });
  const birr = (n: number) => formatBirr(n, locale);
  const kebeles = [...new Set(rows.map((r) => r.kebele))].sort((a, b) => a.localeCompare(b));
  const listed = kebele ? rows.filter((r) => r.kebele === kebele) : rows;
  const chosen = listed.filter((r) => !off.has(r.id) && !isPaid(r.id));
  const total = sumBirr(chosen.map((r) => r.due));
  const cash = notesFor(chosen.map((r) => r.due));
  const paidRows = rows.filter((r) => isPaid(r.id));

  function tick(ids: string[], on: boolean) {
    setSure(false);
    setOff((before) => {
      const next = new Set(before);
      for (const id of ids) {
        if (on) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function record() {
    setSure(false);
    start(
      async () => {
        const settle = (outcomes: [string, Outcome][]) => setDone((before) => new Map([...before, ...outcomes]));
        let lost = !navigator.onLine;
        // Weighings that wait go first: a payment must not overtake the coffee it pays for.
        if (!lost && queue.rows.some((r) => r.status === "pending")) await queue.sync();
        const onPhone = async (rows: PayRow[]) => {
          for (const r of rows) {
            await queue.add({ type: "money", clientRef: refs.get(r.id)!, farmer: r.id, farmerName: r.name, kind: "payment", amount: r.due, method, note: "", day: addisToday() });
            settle([[r.id, "waiting"]]);
          }
        };
        for (const group of batches(chosen)) {
          if (!lost) {
            try {
              const answer = await payDayAction({ method, rows: group.map((r) => ({ farmer: r.id, amount: r.due, clientRef: refs.get(r.id)! })) });
              const unanswered = new Set(answer.filter((a) => a.error === "not_reached").map((a) => a.farmer));
              settle(answer.filter((a) => !unanswered.has(a.farmer)).map((a) => [a.farmer, a.error ? { error: a.error } : "paid"]));
              await onPhone(group.filter((r) => unanswered.has(r.id)));
              continue;
            } catch (e) {
              if (!isConnectionLoss(e) && !isOldPage(e)) throw e;
              lost = true;
            }
          }
          await onPhone(group);
        }
        // It may have been one dropped request only: try what waits at once.
        if (lost) void queue.sync();
      },
    );
  }

  return (
    <div className="grid gap-4">
      <div className="empty:hidden print:hidden">
        <QueuePanel rows={queue.rows} syncing={queue.syncing} onRetry={(ref) => void queue.retry(ref)} onDiscard={(ref) => void queue.discard(ref)} />
      </div>
      <div className="grid gap-4 print:hidden">
        {kebeles.length > 1 ? (
          <div className="grid gap-2">
            <Label htmlFor="payKebele">{t("kebele")}</Label>
            <select id="payKebele" value={kebele} onChange={(e) => { setKebele(e.target.value); setSure(false); }} className={selectClass}>
              <option value="">{t("everyKebele")}</option>
              {kebeles.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <section className="grid gap-2 rounded-md border bg-card p-3" aria-labelledby="bring" aria-live="polite">
          <h2 id="bring" className="flex items-baseline justify-between gap-3 font-semibold">
            <span>{t("chosen", { count: chosen.length })}</span>
            <span className="num text-xl font-bold whitespace-nowrap">{birr(total)}</span>
          </h2>
          {method === "cash" && chosen.length > 0 ? (
            <>
              <p className="text-sm text-muted-foreground">{t("bring")}</p>
              <ul className="num flex flex-wrap gap-2">
                {cash.notes.map((n) => (
                  <li key={n.note} className="rounded-md border px-3 py-1.5">
                    <strong>{n.count}</strong> × {n.note}
                  </li>
                ))}
                {cash.santim > 0 ? <li className="rounded-md border px-3 py-1.5">{t("coins", { amount: birr(cash.santim / 100) })}</li> : null}
              </ul>
            </>
          ) : null}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("list")}</h2>
          <Button type="button" variant="ghost" className="h-auto min-h-11 underline underline-offset-4" onClick={() => tick(listed.map((r) => r.id), chosen.length === 0)}>
            {t(chosen.length === 0 ? "all" : "none")}
          </Button>
        </div>
        <ul className="divide-y rounded-md border bg-card">
          {listed.map((r) => {
            const outcome = done.get(r.id);
            return (
              <li key={r.id}>
                <label className="grid min-h-14 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
                  {outcome === "paid" ? (
                    <CheckCircle2 className="size-5 text-money-in" aria-hidden />
                  ) : outcome === "waiting" ? (
                    <CloudOff className="size-5 text-primary" aria-hidden />
                  ) : (
                    <input type="checkbox" checked={!off.has(r.id)} disabled={pending} onChange={(e) => tick([r.id], e.target.checked)} className="size-5 accent-primary" />
                  )}
                  <span className="grid min-w-0">
                    <span className="font-semibold break-words">{r.name}</span>
                    <span className="num text-sm text-muted-foreground">
                      {farmerCardNumber(r.no)} · {r.kebele}
                    </span>
                    {outcome === "paid" ? <span className="text-sm font-semibold text-money-in">{t("paid")}</span> : outcome === "waiting" ? <span className="text-sm font-semibold">{t("waiting")}</span> : outcome ? <span className="text-sm text-destructive">{tErr(outcome.error)}</span> : null}
                  </span>
                  <span className="num font-semibold whitespace-nowrap">{birr(r.due)}</span>
                </label>
              </li>
            );
          })}
        </ul>

        {paidRows.length > 0 ? (
          <p role="status" className="rounded-md border border-primary bg-accent p-3 font-semibold">
            {t("done", { count: paidRows.length, amount: birr(sumBirr(paidRows.map((r) => r.due))) })}
          </p>
        ) : null}

        {chosen.length > 0 ? (
          <>
            <div className="grid gap-2">
              <Label htmlFor="payMethod">{t("method")}</Label>
              <select id="payMethod" value={method} onChange={(e) => setMethod(e.target.value)} className={selectClass}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {tMethods(m)}
                  </option>
                ))}
              </select>
            </div>
            <PrintButton label={t("print")} />
            <p className="text-sm text-muted-foreground">{t("order")}</p>
            {sure ? (
              <div className="grid gap-2 rounded-md border border-primary p-3">
                <p className="font-semibold">{t("sure", { count: chosen.length, amount: birr(total) })}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="lg" onClick={record}>
                    {t("yes")}
                  </Button>
                  <Button type="button" size="lg" variant="outline" onClick={() => setSure(false)}>
                    {t("no")}
                  </Button>
                </div>
              </div>
            ) : (
              <Button type="button" size="lg" variant="outline" className="h-auto min-h-12 bg-card whitespace-normal" disabled={pending || locked} aria-busy={pending} onClick={() => setSure(true)}>
                {pending ? t("busy") : t("record", { count: chosen.length })}
              </Button>
            )}
          </>
        ) : null}
      </div>

      <article className="hidden text-black print:block">
        <header className="flex items-baseline justify-between gap-4 border-b border-black pb-2">
          <p className="text-lg font-bold">{business}</p>
          <p className="num">{formatEthiopianDate(today, locale)}</p>
        </header>
        <h2 className="pt-2 font-bold">
          {t("sheet")}
          {kebele ? ` · ${kebele}` : ""}
        </h2>
        <table className="num mt-2 w-full text-sm">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-1 pr-2">{t("number")}</th>
              <th className="py-1 pr-2">{t("farmer")}</th>
              <th className="py-1 pr-2">{t("kebele")}</th>
              <th className="py-1 pr-2 text-right">{t("amount")}</th>
              <th className="w-1/3 py-1 pl-4">{t("sign")}</th>
            </tr>
          </thead>
          <tbody>
            {chosen.map((r) => (
              <tr key={r.id} className="break-inside-avoid border-b border-black/40">
                <td className="py-3 pr-2">{farmerCardNumber(r.no)}</td>
                <td className="py-3 pr-2">{r.name}</td>
                <td className="py-3 pr-2">{r.kebele}</td>
                <td className="py-3 pr-2 text-right whitespace-nowrap">{birr(r.due)}</td>
                <td />
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td className="py-2" colSpan={3}>
                {t("chosen", { count: chosen.length })}
              </td>
              <td className="py-2 pr-2 text-right whitespace-nowrap">{birr(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
        <p className="mt-10 w-1/2 border-t border-black pt-1 text-sm">{t("paidBy")}</p>
      </article>
    </div>
  );
}
