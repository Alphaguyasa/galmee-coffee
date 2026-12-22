"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Search } from "lucide-react";
import { FarmerScan } from "@/components/coffee/farmer-scan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { matchFarmers, type ScanFarmer } from "@/lib/card-scan";
import { farmerCardNumber } from "@/lib/galmee/farmer-card";
import { formatBirr } from "@/lib/money";
import { cn } from "@/lib/utils";

/** `scanned` is set when the farmer came from a card: what is due, or null when that could not be asked. */
export type PickedFarmer = { farmer: ScanFarmer; scanned?: { due: number | null } };

const MAX_RESULTS = 6;

/** Finds a farmer by card, name, kebele, phone or number, from the list on the phone, so it works with no network. */
export function FarmerPicker({ farmers, picked, onPick }: { farmers: ScanFarmer[]; picked: PickedFarmer | null; onPick: (picked: PickedFarmer | null) => void }) {
  const t = useTranslations("buy");
  const tScan = useTranslations("scan");
  const locale = useLocale() as Locale;
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => matchFarmers(farmers, query, MAX_RESULTS), [farmers, query]);

  function pick(next: PickedFarmer | null) {
    setQuery("");
    onPick(next);
  }

  if (picked) {
    const { farmer, scanned } = picked;
    const due = scanned?.due ?? null;
    return (
      <div className={cn("flex items-center justify-between gap-2 rounded-md border bg-card p-3", scanned && "border-primary bg-accent")}>
        <div className="min-w-0" role={scanned ? "status" : undefined}>
          {scanned ? <p className="flex items-center gap-1 text-sm font-semibold text-primary"><CheckCircle2 className="size-4 shrink-0" aria-hidden />{tScan("read")}</p> : null}
          <p className="truncate font-semibold">{farmer.name}</p>
          <p className="num truncate text-sm text-muted-foreground">{farmerCardNumber(farmer.no)} · {farmer.kebele}</p>
          {scanned ? (
            <p className={cn("num text-sm font-semibold", due !== null && due < 0 && "text-owed")}>
              {due === null ? tScan("dueUnknown") : due < 0 ? t("stillOwes", { amount: formatBirr(-due, locale) }) : t("nowDue", { amount: formatBirr(due, locale) })}
            </p>
          ) : null}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => pick(null)}>{t("change")}</Button>
      </div>
    );
  }

  return (
    <>
      <FarmerScan farmers={farmers} onFound={(farmer, due) => pick({ farmer, scanned: { due } })} onManual={() => searchRef.current?.focus()} />
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          ref={searchRef}
          aria-label={t("searchFarmer")}
          placeholder={t("searchFarmer")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
          autoComplete="off"
        />
      </div>
      {query.trim() && results.length === 0 ? <p className="text-sm text-muted-foreground">{t("noFarmer")}</p> : null}
      {results.length ? (
        <ul className="grid gap-1">
          {results.map((f) => (
            <li key={f.id}>
              <button type="button" onClick={() => pick({ farmer: f })} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 text-left hover:bg-accent">
                <span className="min-w-0 truncate font-medium">{f.name}</span>
                <span className="num shrink-0 text-sm text-muted-foreground">{f.kebele} · {farmerCardNumber(f.no)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
