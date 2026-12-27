"use client";

import { typedNumber } from "@/lib/galmee/typed-number";
import { useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { isConnectionLoss, isOldPage } from "@/lib/galmee/steady";
import { useBilling } from "@/lib/galmee/use-billing";
import { CheckCircle2, CloudOff } from "lucide-react";
import { recordAdvanceAction } from "@/actions/coffee";
import { FarmerPicker, type PickedFarmer } from "@/components/coffee/farmer-picker";
import { selectClass } from "@/components/coffee/fields";
import { QueuePanel } from "@/components/coffee/queue-panel";
import { usePurchaseQueue } from "@/components/coffee/use-purchase-queue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import type { ScanFarmer } from "@/lib/card-scan";
import { addisToday } from "@/lib/day";
import { formatBirr } from "@/lib/money";
import { waitingDue, type QueueOwner } from "@/lib/offline/purchase-queue";

type Kind = "payment" | "advance";
const METHODS = ["cash", "telebirr", "cbe_birr", "bank"] as const;
const NO_FARMERS: ScanFarmer[] = [];

const watchNetwork = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

/**
 * Money given to a farmer: a payment for coffee or an advance. Without a connection it is kept on the
 * phone behind the weighings already waiting, and sent with them.
 */
export function MoneyForm({
  fixed,
  farmers = NO_FARMERS,
  initial,
  dues,
  owner,
}: {
  /** The farmer whose page this is; without it the farmer is chosen from `farmers`. */
  fixed?: ScanFarmer;
  farmers?: ScanFarmer[];
  /** Chosen already, when coming from a weighing. */
  initial?: ScanFarmer;
  /** What each farmer is due by id; a farmer who is not in it is settled. */
  dues: Record<string, number>;
  owner: QueueOwner;
}) {
  const t = useTranslations("pay");
  const tBuy = useTranslations("buy");
  const tForm = useTranslations("statement");
  const tMethods = useTranslations("methods");
  const tErrors = useTranslations("errors");
  const locale = useLocale() as Locale;
  const queue = usePurchaseQueue(owner);
  const online = useSyncExternalStore(watchNetwork, () => navigator.onLine, () => true);
  const [picked, setPicked] = useState<PickedFarmer | null>(initial ? { farmer: initial } : null);
  // Until the clerk chooses, the form follows the balance: a payment when something is due, else an advance.
  const [chosenKind, setChosenKind] = useState<Kind | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<string>("cash");
  const [note, setNote] = useState("");
  // One reference per handover of money: a double tap, a retry or a later sync cannot record it twice.
  const [clientRef, setClientRef] = useState(() => crypto.randomUUID());
  const { locked } = useBilling();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kept: boolean; text: string; slip?: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const farmer = fixed ?? picked?.farmer ?? null;
  const known = farmer ? (picked?.scanned?.due ?? dues[farmer.id] ?? 0) : 0;
  const waiting = farmer ? waitingDue(queue.rows, farmer.id) : 0;
  const due = Math.round((known + waiting) * 100) / 100;
  const kind: Kind = chosenKind ?? (due > 0 ? "payment" : "advance");
  const value = typedNumber(amount) ?? 0;
  const ready = farmer !== null && value > 0;

  function pick(next: PickedFarmer | null) {
    setPicked(next);
    setChosenKind(null);
    setAmount("");
    setError(null);
    if (next) setNotice(null);
  }

  function finish(text: string, kept: boolean, slip?: string) {
    setNotice({ text, kept, slip });
    setClientRef(crypto.randomUUID());
    setPicked(null);
    setChosenKind(null);
    setAmount("");
    setNote("");
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!farmer || !ready || pending || locked) return;
    setError(null);
    setNotice(null);
    const shown = { name: farmer.name, amount: formatBirr(value, locale) };

    async function keepOnPhone() {
      if (!farmer) return;
      try {
        await queue.add({ type: "money", clientRef, farmer: farmer.id, farmerName: farmer.name, kind, amount: value, method, note, day: addisToday() });
        finish(t("queued", shown), true);
      } catch {
        setError("generic");
      }
    }

    const waitingRows = queue.rows.some((r) => r.status === "pending");
    const data = new FormData();
    for (const [key, field] of Object.entries({ farmer: farmer.id, kind, amount, method, note, clientRef })) data.set(key, field);
    startTransition(async () => {
      if (!navigator.onLine) return keepOnPhone();
      try {
        // Older rows go first: a payment must not overtake the weighing it pays for.
        if (waitingRows) await queue.sync();
        const state = await recordAdvanceAction(undefined, data);
        if (state?.error === "not_reached") await keepOnPhone();
        else if (state?.error) setError(state.error);
        else finish(t(kind === "payment" ? "donePayment" : "doneAdvance", shown), false, state?.id);
      } catch (e) {
        // The connection broke, or this page is older than the app; anything else (a redirect to the login) is passed on.
        if (!isConnectionLoss(e) && !isOldPage(e)) throw e;
        await keepOnPhone();
      }
    });
  }

  return (
    <div className="grid gap-4">
      <QueuePanel rows={queue.rows} syncing={queue.syncing} onRetry={(ref) => void queue.retry(ref)} onDiscard={(ref) => void queue.discard(ref)} />
      {notice ? (
        <div role="status" className="flex items-start gap-2 rounded-md border border-primary bg-accent p-3 font-semibold">
          {notice.kept ? <CloudOff className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />}
          <div className="grid gap-1">
            <p className="num">{notice.text}</p>
            {notice.slip ? <Link href={`/pay/slip/${notice.slip}`} className="text-sm text-primary underline underline-offset-4">{t("printSlip")}</Link> : null}
          </div>
        </div>
      ) : null}
      <form onSubmit={submit} className="grid gap-4">
        {fixed ? null : (
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-semibold">{t("toFarmer")}</legend>
            <FarmerPicker farmers={farmers} picked={picked} onPick={pick} />
          </fieldset>
        )}
        {farmer ? (
          <>
            <div className="num grid gap-1 text-sm empty:hidden">
              {fixed || picked?.scanned?.due != null ? null : (
                <p className="font-semibold">{known < 0 ? tBuy("stillOwes", { amount: formatBirr(-known, locale) }) : tBuy("nowDue", { amount: formatBirr(known, locale) })}</p>
              )}
              {waiting !== 0 ? (
                <p>{t("withWaiting", { amount: due < 0 ? tBuy("stillOwes", { amount: formatBirr(-due, locale) }) : tBuy("nowDue", { amount: formatBirr(due, locale) }) })}</p>
              ) : null}
              {online ? null : <p className="text-muted-foreground">{t("stale")}</p>}
            </div>
            <div className="grid gap-4 md:grid-cols-2 md:items-start">
              <div className="grid gap-2">
                <Label htmlFor="kind">{tForm("kind")}</Label>
                <select id="kind" value={kind} onChange={(e) => setChosenKind(e.target.value as Kind)} className={selectClass}>
                  <option value="payment">{tForm("kindPayment")}</option>
                  <option value="advance">{tForm("kindAdvance")}</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="amount">{tForm("amount")}</Label>
                <Input id="amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} className="num text-lg" required />
                {kind === "payment" && due > 0 && value !== due ? (
                  <Button type="button" variant="outline" onClick={() => setAmount(String(due))}>{t("all", { amount: formatBirr(due, locale) })}</Button>
                ) : null}
                {kind === "payment" && value > Math.max(due, 0) ? <p className="num text-sm text-owed" role="status">{t("over", { amount: formatBirr(Math.max(due, 0), locale) })}</p> : null}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="method">{tForm("method")}</Label>
                <select id="method" value={method} onChange={(e) => setMethod(e.target.value)} className={selectClass}>
                  {METHODS.map((m) => <option key={m} value={m}>{tMethods(m)}</option>)}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="note">{tForm("note")}</Label>
                <Input id="note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            </div>
            {locked || error ? <p role="alert" className="text-sm text-destructive">{tErrors(locked || !error ? "locked" : error)}</p> : null}
            <Button type="submit" size="lg" disabled={!ready || pending || locked} aria-busy={pending}>{t(kind === "payment" ? "recordPayment" : "recordAdvance")}</Button>
          </>
        ) : null}
      </form>
    </div>
  );
}
