"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const FIELDS = ["to", "driver", "phone", "plate", "bags", "weight", "note"] as const;
type Field = (typeof FIELDS)[number];

/**
 * The paper that travels with a lot. What is typed stays on this screen until it is closed. It prints alone: pressing
 * its button hides the list of farmers from the paper, and the other way round (`data-print` on the page).
 */
export function DeliveryNote({ business, lot, date, dispatchedTo, kebeles }: { business: string; lot: { code: string; grade: string; kg: string }; date: string; dispatchedTo: string | null; kebeles: string }) {
  const t = useTranslations("lotPage");
  const [v, setV] = useState<Record<Field, string>>({ to: dispatchedTo ?? "", driver: "", phone: "", plate: "", bags: "", weight: lot.kg, note: "" });
  const set = (k: Field, value: string) => setV((old) => ({ ...old, [k]: value }));

  const print = () => {
    document.documentElement.dataset.print = "note";
    // On a phone print() returns at once, so the mark goes when the print sheet is closed.
    window.addEventListener("afterprint", () => delete document.documentElement.dataset.print, { once: true });
    window.print();
  };
  const row = (label: string, value: string) => (
    <div key={label} className="flex justify-between gap-6 border-b border-black/40 py-2">
      <dt>{label}</dt>
      <dd className="num min-w-0 text-right font-semibold break-words">{value.trim() || "\u00a0"}</dd>
    </div>
  );

  return (
    <section aria-labelledby="delivery-note" className="delivery-note grid gap-4">
      <div className="grid gap-4 print:hidden">
        <div className="grid gap-1">
          <h2 id="delivery-note" className="text-lg font-semibold">{t("noteTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("noteIntro")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map((k) => (
            <label key={k} className="grid gap-1.5 text-sm font-medium">
              {t(k)}
              <Input value={v[k]} maxLength={120} autoComplete="off" inputMode={k === "phone" ? "tel" : k === "bags" ? "numeric" : k === "weight" ? "decimal" : undefined} onChange={(e) => set(k, e.target.value)} />
            </label>
          ))}
        </div>
        <Button type="button" size="lg" variant="outline" className="h-auto min-h-12 whitespace-normal sm:justify-self-start" onClick={print}>
          <Printer aria-hidden />
          {t("printNote")}
        </Button>
      </div>
      <article className="hidden gap-5 text-black print:grid">
        <header className="flex items-start justify-between gap-4">
          <p className="min-w-0 text-xl font-bold break-words">{business}</p>
          <div className="shrink-0 text-right">
            <p className="text-lg font-bold">{t("paper")}</p>
            <p className="num">{t("title", { code: lot.code })}</p>
          </div>
        </header>
        <dl>
          {row(t("date"), date)}
          {row(t("grade"), lot.grade)}
          {row(t("sentFrom"), kebeles)}
          {row(t("to"), v.to)}
          {row(t("driver"), [v.driver, v.phone].filter((x) => x.trim()).join(" · "))}
          {row(t("plate"), v.plate)}
          {row(t("bags"), v.bags)}
          {row(t("weight"), v.weight)}
          {row(t("received"), "")}
          {v.note.trim() ? row(t("note"), v.note) : null}
        </dl>
        <div className="grid grid-cols-3 gap-6 pt-16 text-sm">
          {[t("sender"), t("driver"), t("receiver")].map((who) => (
            <p key={who} className="border-t border-black pt-1">
              <span className="font-semibold">{who}</span>: {t("signed")}
            </p>
          ))}
        </div>
        <p className="text-sm">{t("permit")}</p>
      </article>
    </section>
  );
}
