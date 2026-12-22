"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { lookupCardAction } from "@/actions/coffee";
import { QrScanner } from "@/components/galmee/qr-scanner";
import { resolveScan, type ScanFarmer } from "@/lib/card-scan";

const NO_FARMERS: ScanFarmer[] = [];

/** "Scan card" button: reads the QR on a farmer's card and hands over the farmer. */
export function FarmerScan({
  farmers = NO_FARMERS,
  onFound,
  onManual,
}: {
  /** Farmers kept on the phone, so a card can be read with no network. */
  farmers?: ScanFarmer[];
  /** `due` is null when the server could not be asked; negative when the farmer owes. */
  onFound: (farmer: ScanFarmer, due: number | null) => void;
  /** The clerk wants to type the number instead. */
  onManual?: () => void;
}) {
  const t = useTranslations("scan");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function handle(code: string) {
    setProblem(null);
    setBusy(true);
    const result = await resolveScan(code, { cached: farmers, online: navigator.onLine, lookup: lookupCardAction });
    setBusy(false);
    if (result.kind === "found") onFound(result.farmer, result.due);
    else setProblem(result.kind);
  }

  return (
    <div className="grid gap-2">
      <QrScanner lang={locale} label={busy ? t("checking") : t("scan")} disabled={busy} onCode={(code) => void handle(code)} onManual={onManual} />
      {problem ? <p role="alert" className="text-sm text-destructive">{t(problem)}</p> : null}
    </div>
  );
}

/** The same button on the farmer list: a scanned card opens that farmer's statement, where money is given. */
export function FarmerScanLink({ searchId }: { searchId: string }) {
  const router = useRouter();
  return <FarmerScan onFound={(f) => router.push(`/farmers/${f.id}`)} onManual={() => document.getElementById(searchId)?.focus()} />;
}
