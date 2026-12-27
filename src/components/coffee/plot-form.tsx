"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CloudOff } from "lucide-react";
import { addPlotAction } from "@/actions/plots";
import { PlotPlace } from "@/components/coffee/plot-place";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { typedNumber } from "@/lib/galmee/typed-number";
import { isConnectionLoss, isOldPage } from "@/lib/galmee/steady";
import { addisToday } from "@/lib/day";
import { enqueue, type QueueOwner } from "@/lib/offline/purchase-queue";
import { idbQueueStore } from "@/lib/offline/purchase-queue-db";
import { readPlace } from "@/lib/plots";

/** A field of a farmer. There is rarely a network where coffee grows: then it waits on the phone with the weighings. */
export function PlotForm({ farmer, owner }: { farmer: { id: string; name: string }; owner: QueueOwner }) {
  const t = useTranslations("plots");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  const [round, setRound] = useState(0);
  const [clientRef, setClientRef] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"saved" | "kept" | null>(null);
  const [pending, start] = useTransition();

  function finish(how: "saved" | "kept") {
    setDone(how);
    setClientRef(crypto.randomUUID());
    setRound((n) => n + 1);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    setDone(null);
    // Checked here too: in the field nobody else answers.
    const at = readPlace(text("place"));
    const hectares = text("hectares") ? typedNumber(text("hectares"), 3) : null;
    if (!at) return setError("bad_place");
    if (text("hectares") && !(hectares !== null && hectares > 0 && hectares <= 1000)) return setError("bad_size");
    setError(null);
    data.set("farmer", farmer.id);
    data.set("clientRef", clientRef);

    async function keep() {
      try {
        await enqueue(idbQueueStore, { type: "plot", clientRef, ...owner, farmer: farmer.id, farmerName: farmer.name, day: addisToday(), ...at!, hectares, name: text("name"), accuracy: text("accuracy") ? Number(text("accuracy")) : null });
        finish("kept");
      } catch {
        setError("generic");
      }
    }
    start(async () => {
      if (!navigator.onLine) return keep();
      try {
        const state = await addPlotAction(undefined, data);
        if (state?.error === "not_reached") return await keep();
        if (state?.error) return setError(state.error);
        finish("saved");
        router.refresh();
      } catch (err) {
        if (!isConnectionLoss(err) && !isOldPage(err)) throw err;
        await keep();
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <div key={round} className="grid gap-3">
        <PlotPlace />
        <div className="grid gap-2">
          <Label htmlFor="plot-ha">{t("hectares")}</Label>
          <Input id="plot-ha" name="hectares" inputMode="decimal" autoComplete="off" className="num" aria-describedby="plot-ha-hint" />
          <p id="plot-ha-hint" className="text-sm text-muted-foreground">{t("hectaresHint")}</p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="plot-name">{t("name")}</Label>
          <Input id="plot-name" name="name" autoComplete="off" maxLength={60} />
        </div>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{tErrors(error)}</p> : null}
      {done ? (
        <p role="status" className="flex items-start gap-2 text-sm">
          {done === "kept" ? <CloudOff className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> : null}
          {t(done)}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={pending} aria-busy={pending}>{t("save")}</Button>
    </form>
  );
}
