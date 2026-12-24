import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { MessageSquareText, Search, Users, UserSearch } from "lucide-react";
import { addFarmerAction } from "@/actions/coffee";
import { EmptyState } from "@/components/galmee/empty-state";
import { ListRow, ListSheet } from "@/components/galmee/list-row";
import { FarmerScanLink } from "@/components/coffee/farmer-scan";
import { ActionForm } from "@/components/coffee/action-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/config";
import { farmerCardNumber } from "@/lib/galmee/farmer-card";
import { formatBirr, formatKg } from "@/lib/money";
import { getToPay, listFarmersToPay, searchFarmers } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

export default async function FarmersPage({ searchParams }: { searchParams: Promise<{ q?: string; show?: string; all?: string }> }) {
  const { q: qRaw, show, all } = await searchParams;
  const q = typeof qRaw === "string" ? qRaw.slice(0, 60) : "";
  const locale = (await getLocale()) as Locale;
  // A search always looks at every farmer.
  const toPay = show === "to-pay" && !q;
  const [t, tm, { rows, more }, owed, { profile }] = await Promise.all([
    getTranslations("farmers"),
    getTranslations("farmerMessages"),
    toPay ? listFarmersToPay().then((r) => ({ rows: r, more: false })) : searchFarmers(q, all === "1"),
    getToPay(),
    getSession(),
  ]);

  return (
    <div className="grid gap-4">
      <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
      <form className="flex gap-2" role="search">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="farmer-search" name="q" defaultValue={q} aria-label={t("search")} placeholder={t("search")} className="pl-9" />
        </div>
        <Button type="submit" variant="outline">{t("searchAction")}</Button>
      </form>
      <FarmerScanLink searchId="farmer-search" />

      <Link href="/messages" prefetch={false} className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold text-primary underline underline-offset-4">
        <MessageSquareText className="size-4 shrink-0" aria-hidden />
        {tm("link")}
      </Link>
      {profile.role === "staff" ? null : (
        <Link href="/farmers/quiet" prefetch={false} className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold text-primary underline underline-offset-4">
          <UserSearch className="size-4 shrink-0" aria-hidden />
          {t("quiet")}
        </Link>
      )}

      {owed.farmers > 0 || toPay ? (
        <Link href={toPay ? "/farmers" : "/farmers?show=to-pay"} prefetch={false} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border bg-card px-3 py-2">
          <span className="grid">
            <span className="font-semibold">{t("toPay", { count: owed.farmers })}</span>
            <span className="text-sm text-primary underline underline-offset-4">{t(toPay ? "showEveryone" : "showToPay")}</span>
          </span>
          <span className="num font-bold whitespace-nowrap">{formatBirr(owed.amount, locale)}</span>
        </Link>
      ) : null}

      {toPay && rows.length > 0 ? (
        <Link href="/pay/day" className={buttonVariants({ size: "lg" })}>{t("payDay")}</Link>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState icon={Users} message={q ? t("noMatch") : toPay ? t("nobodyToPay") : t("empty")} />
      ) : (
        <ListSheet>
          {rows.map((f) => (
            <ListRow
              key={f.id}
              href={`/farmers/${f.id}`}
              title={`${f.name}${f.active ? "" : ` (${t("inactive")})`}`}
              sub={<span className="num">{farmerCardNumber(f.no)} · {f.kebele}{f.phone ? ` · ${f.phone}` : ""}</span>}
              right={
                <>
                  <span className={`num font-semibold whitespace-nowrap ${f.due < 0 ? "text-owed" : ""}`}>{formatBirr(Math.abs(f.due), locale)}</span>
                  <span className="num text-sm text-muted-foreground">{f.due < 0 ? t("owes") : f.due > 0 ? t("due") : `${formatKg(f.kg)} kg`}</span>
                </>
              }
            />
          ))}
        </ListSheet>
      )}
      {more ? (
        <p className="text-sm text-muted-foreground">
          {t("more")}{" "}
          <Link href={`/farmers?${new URLSearchParams({ ...(q ? { q } : {}), all: "1" })}`} prefetch={false} scroll={false} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">{t("showEveryone")}</Link>
        </p>
      ) : null}

      {profile.role !== "staff" ? (
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <Link href="/cards" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">{t("cardsLink")}</Link>
          <Link href="/farmers/import" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">{t("importLink")}</Link>
        </div>
      ) : null}

      <details className="rounded-md border bg-card p-3" open={rows.length === 0 && !q && !toPay}>
        <summary className="cursor-pointer font-semibold">{t("add")}</summary>
        <ActionForm action={addFarmerAction} submitLabel={t("addAction")} className="mt-3 grid gap-3">
          <div className="grid gap-2"><Label htmlFor="name">{t("name")}</Label><Input id="name" name="name" required maxLength={120} /></div>
          <div className="grid gap-2"><Label htmlFor="kebele">{t("kebele")}</Label><Input id="kebele" name="kebele" required maxLength={80} /></div>
          <div className="grid gap-2"><Label htmlFor="phone">{t("phone")}</Label><Input id="phone" name="phone" type="tel" maxLength={20} /></div>
        </ActionForm>
      </details>
    </div>
  );
}
