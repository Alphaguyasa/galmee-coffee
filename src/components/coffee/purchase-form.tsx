"use client";

import { typedNumber } from "@/lib/galmee/typed-number";
import { useActionState, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, CloudOff } from "lucide-react";
import { recordPurchaseAction, type ActionState } from "@/actions/coffee";
import { FarmerPicker, type PickedFarmer } from "@/components/coffee/farmer-picker";
import { QueuePanel } from "@/components/coffee/queue-panel";
import { SackScale } from "@/components/coffee/sack-scale";
import { usePurchaseQueue } from "@/components/coffee/use-purchase-queue";
import { selectClass } from "@/components/coffee/fields";
import { usePhonePoint, type PointOption } from "@/components/coffee/use-phone-point";
import { ClientRefInput } from "@/components/galmee/client-ref-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import type { ScanFarmer } from "@/lib/card-scan";
import { isConnectionLoss, isOldPage } from "@/lib/galmee/steady";
import { useBilling } from "@/lib/galmee/use-billing";
import { addisToday } from "@/lib/day";
import { formatBirr, formatKg, previewAmount } from "@/lib/money";
import type { QueueOwner } from "@/lib/offline/purchase-queue";
import { NOTE_MAX, noteWithPercent, paidKg, percentOf } from "@/lib/sacks";
import { alreadyWeighed, type TodaysWeighing } from "@/lib/same-weighing";
import { cn } from "@/lib/utils";

export type GradeOption = { id: string; code: string; name: string; defaultPrice: number };

export function PurchaseForm({ farmers, grades, points = [], todays, owner }: { farmers: ScanFarmer[]; grades: GradeOption[]; points?: PointOption[]; todays: { day: string; rows: TodaysWeighing[] }; owner: QueueOwner }) {
  const t = useTranslations("buy");
  const tErrors = useTranslations("errors");
  const locale = useLocale() as Locale;
  const queue = usePurchaseQueue(owner);
  const { locked } = useBilling();
  const [point, setPoint] = usePhonePoint(owner.tenantId, points);
  const formRef = useRef<HTMLFormElement>(null);
  const [queued, setQueued] = useState<{ name: string; kg: number } | null>(null);
  // One reference per weighing: a double tap, a retry or a later sync cannot record it twice.
  const [clientRef, setClientRef] = useState(() => crypto.randomUUID());
  const [picked, setPicked] = useState<PickedFarmer | null>(null);
  const farmer = picked?.farmer ?? null;
  const [grade, setGrade] = useState<GradeOption | null>(grades.length === 1 ? grades[0] : null);
  const [kg, setKg] = useState("");
  const [sacks, setSacks] = useState<number[]>([]);
  const [net, setNet] = useState(0);
  const [percent, setPercent] = useState("");
  const [note, setNote] = useState("");
  const [price, setPrice] = useState(grades.length === 1 ? String(grades[0].defaultPrice) : "");

  /** Offline (or the request never reached the server): keep the weighing on the phone and start a fresh form. */
  async function keepOnPhone(formData: FormData): Promise<ActionState> {
    if (!farmer || !grade) return { error: "form" };
    const weighed = typedNumber(String(formData.get("kg")), 3) ?? 0;
    await queue.add({
      clientRef, farmer: farmer.id, farmerName: farmer.name, grade: grade.id, gradeName: grade.name,
      kg: weighed, price: typedNumber(String(formData.get("price"))) ?? 0, moisture: String(formData.get("moisture") ?? ""), day: addisToday(), point: point || undefined,
    });
    setQueued({ name: farmer.name, kg: weighed });
    setClientRef(crypto.randomUUID());
    setPicked(null);
    setKg("");
    setSacks([]);
    setPercent("");
    setNote("");
    return undefined;
  }

  async function submit(prev: ActionState, formData: FormData): Promise<ActionState> {
    setQueued(null);
    if (!navigator.onLine) return keepOnPhone(formData);
    try {
      const answer = await recordPurchaseAction(prev, formData);
      return answer?.error === "not_reached" ? await keepOnPhone(formData) : answer;
    } catch (error) {
      // The connection broke, or this page is older than the app; anything else (the redirect after saving) is passed on.
      if (isConnectionLoss(error) || isOldPage(error)) return keepOnPhone(formData);
      throw error;
    }
  }

  const [state, formAction, pending] = useActionState(submit, undefined);

  const kgValue = typedNumber(kg, 3) ?? 0;
  const priceValue = typedNumber(price) ?? 0;
  const ready = farmer && grade && kgValue > 0 && priceValue > 0;
  const again = farmer && grade && kgValue > 0 && alreadyWeighed({ farmerId: farmer.id, grade: grade.name, kg: kgValue, day: addisToday() }, todays, queue.rows);

  return (
    <div className="grid gap-4">
      <QueuePanel rows={queue.rows} syncing={queue.syncing} onRetry={(ref) => void queue.retry(ref)} onDiscard={(ref) => void queue.discard(ref)} />
      {queued ? (
        <p role="status" className="flex items-start gap-2 rounded-md border border-primary bg-accent p-3 font-semibold">
          <CloudOff className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <span className="num">{t("queued", { name: queued.name, kg: formatKg(queued.kg) })}</span>
        </p>
      ) : null}
      <form ref={formRef} action={formAction} className="grid gap-5 md:grid-cols-2 md:items-start">
        <ClientRefInput value={clientRef} />
        <input type="hidden" name="farmer" value={farmer?.id ?? ""} />
        <input type="hidden" name="grade" value={grade?.id ?? ""} />
        {points.length > 0 ? (
          <div className="grid gap-2 md:col-span-2 md:max-w-sm">
            <Label htmlFor="point">{t("point")}</Label>
            <select id="point" name="point" value={point} onChange={(e) => setPoint(e.target.value)} className={selectClass}>
              <option value="">{t("noPoint")}</option>
              {points.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="grid gap-5">
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-semibold">{t("farmer")}</legend>
            <FarmerPicker farmers={farmers} picked={picked} onPick={setPicked} />
          </fieldset>

          <fieldset className="grid gap-2">
            <legend className="mb-2 font-semibold">{t("grade")}</legend>
            <div className="grid grid-cols-2 gap-2">
              {grades.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={grade?.id === g.id}
                  onClick={() => { setGrade(g); setPrice(String(g.defaultPrice)); }}
                  className={cn("flex min-h-14 items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 text-left", grade?.id === g.id && "border-primary bg-accent font-semibold")}
                >
                  <span className="min-w-0 break-words">{g.name}</span>
                  {grade?.id === g.id ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : <span className="num shrink-0 text-sm text-muted-foreground">{g.code}</span>}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="kg">{t("kg")}</Label>
              <Input id="kg" name="kg" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} readOnly={sacks.length > 0} className="num text-lg read-only:bg-muted" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="price">{t("price")}</Label>
              <Input id="price" name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="num text-lg" required />
            </div>
          </div>
          <SackScale
            tenantId={owner.tenantId}
            sacks={sacks}
            percent={percent}
            onPercent={(typed, weighed) => {
              setPercent(typed);
              if (sacks.length) setKg(String(paidKg(weighed, percentOf(typed) ?? 0)));
            }}
            onChange={(next, weighed) => {
              setSacks(next);
              setNet(weighed);
              setKg(next.length ? String(paidKg(weighed, percentOf(percent) ?? 0)) : "");
            }}
          />
          <div className="grid gap-2">
            <Label htmlFor="moisture">{t("moisture")}</Label>
            <Input id="moisture" value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} placeholder={t("moistureHint")} />
            <input type="hidden" name="moisture" value={sacks.length ? noteWithPercent(note, net, percentOf(percent) ?? 0) : note} />
          </div>
          <div className="rounded-md bg-readout p-4 text-readout-foreground" aria-live="polite">
            <p className="text-sm">{t("amount")}</p>
            <p className="num text-3xl font-bold">{ready ? formatBirr(previewAmount(kgValue, priceValue), locale) : "—"}</p>
          </div>
          {again ? <p role="status" className="rounded-md border border-owed/40 bg-card p-3 text-sm font-semibold text-owed">{t("again", { name: farmer.name, kg: formatKg(kgValue) })}</p> : null}
          {locked || state?.error ? <p role="alert" className="text-sm text-destructive">{tErrors(locked || !state?.error ? "locked" : state.error)}</p> : null}
          <Button type="submit" size="lg" disabled={!ready || pending || locked} aria-busy={pending}>{t("record")}</Button>
        </div>
      </form>
    </div>
  );
}
