"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { usePhoneValue } from "@/components/coffee/use-phone-point";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatKg } from "@/lib/money";
import { netKg, paidKg, percentOf, sackProblem, weightOf, type SackProblem } from "@/lib/sacks";

/**
 * Several sacks on one weighing: each weight is typed as the scale shows it, the empty sack is taken off every time and
 * the kilos of the form follow. The weight of an empty sack is remembered on the phone.
 */
export function SackScale({
  tenantId,
  sacks,
  percent,
  onPercent,
  onChange,
}: {
  tenantId: string;
  sacks: readonly number[];
  /** Taken off for damp or dirty coffee, as typed; it starts empty for every farmer. */
  percent: string;
  onPercent: (typed: string, net: number) => void;
  onChange: (sacks: number[], net: number) => void;
}) {
  const t = useTranslations("sacks");
  const [saved, save] = usePhoneValue(`galmee_coffee_sack:${tenantId}`);
  const percentInput = useRef<HTMLInputElement>(null);
  const [weight, setWeight] = useState("");
  const [problem, setProblem] = useState<SackProblem | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const empty = weightOf(saved) ?? 0;
  const off = percentOf(percent);
  const net = netKg(sacks, empty);

  // A weight that was typed but not added yet would be left out of the purchase: the form waits for it.
  useEffect(() => {
    input.current?.setCustomValidity(weight.trim() ? t("pending") : "");
  }, [weight, t]);
  useEffect(() => {
    percentInput.current?.setCustomValidity(off === null ? t("offWrong") : "");
  }, [off, t]);

  const change = (next: number[], sack = empty) => onChange(next, netKg(next, sack));
  function add() {
    const wrong = sackProblem(weight, empty);
    setProblem(wrong);
    if (!wrong) {
      change([...sacks, weightOf(weight) ?? 0]);
      setWeight("");
    }
    input.current?.focus();
  }

  return (
    <details className="rounded-md border bg-card">
      <summary className="flex min-h-12 cursor-pointer items-center px-3 font-semibold">{t("title")}</summary>
      <div className="grid gap-3 border-t p-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <div className="grid gap-2">
            <Label htmlFor="sack-weight">{t("weight", { no: sacks.length + 1 })}</Label>
            <Input
              ref={input}
              id="sack-weight"
              inputMode="decimal"
              autoComplete="off"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              onKeyDown={(e) => {
                // Enter adds the sack; it must not record the purchase.
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? "sack-problem" : undefined}
              className="num text-lg"
            />
          </div>
          <Button type="button" variant="outline" onClick={add}>{t("add")}</Button>
        </div>
        {problem ? <p id="sack-problem" role="alert" className="text-sm text-destructive">{t(problem === "weight" ? "wrong" : "lighter")}</p> : null}
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-2">
          <Label htmlFor="sack-empty">{t("empty")}</Label>
          <Input
            id="sack-empty"
            inputMode="decimal"
            autoComplete="off"
            value={saved}
            placeholder="0"
            onChange={(e) => {
              save(e.target.value);
              if (sacks.length) change([...sacks], weightOf(e.target.value) ?? 0);
            }}
            className="num"
          />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-2">
          <Label htmlFor="sack-off">{t("off")}</Label>
          <Input ref={percentInput} id="sack-off" inputMode="decimal" autoComplete="off" value={percent} placeholder="0" onChange={(e) => onPercent(e.target.value, net)} aria-invalid={off === null ? true : undefined} aria-describedby={off === null ? "off-problem" : undefined} className="num" />
        </div>
        {off === null ? <p id="off-problem" role="alert" className="text-sm text-destructive">{t("offWrong")}</p> : null}
        {off && sacks.length === 0 ? <p className="text-sm text-muted-foreground">{t("offNeedsSacks")}</p> : null}
        {sacks.length > 0 ? (
          <>
            <ol className="flex flex-wrap gap-2">
              {sacks.map((w, i) => (
                <li key={i} className="num flex items-center rounded-md border pl-3">
                  {formatKg(w)}
                  <button type="button" onClick={() => change(sacks.filter((_, j) => j !== i))} aria-label={t("remove", { no: i + 1, kg: formatKg(w) })} className="grid size-11 place-items-center text-muted-foreground">
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ol>
            <p className="num text-sm" role="status">
              {t("sum", { count: sacks.length, gross: formatKg(netKg(sacks, 0)), empty: formatKg(netKg(sacks, 0) - netKg(sacks, empty)), net: formatKg(net) })}
              {off ? ` ${t("less", { percent: off, kg: formatKg(paidKg(net, off)) })}` : ""}
            </p>
          </>
        ) : null}
      </div>
    </details>
  );
}
