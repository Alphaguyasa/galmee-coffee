import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, IdCard } from "lucide-react";
import { prepareCardsAction } from "@/actions/coffee";
import { ActionForm } from "@/components/coffee/action-form";
import { SelectField } from "@/components/coffee/fields";
import { PaperLang } from "@/components/coffee/paper-lang";
import { cardPaperFromParam, LinkSwitch } from "@/components/coffee/paper-switch";
import { PrintButton } from "@/components/coffee/print-button";
import { EmptyState } from "@/components/galmee/empty-state";
import { FarmerCards } from "@/components/galmee/farmer-card";
import { Button } from "@/components/ui/button";
import { cardPage, cardPageCount, cardsHref, CARDS_PER_PAGE, type CardFilter } from "@/lib/card-pages";
import { addisDay, isoToEth } from "@/lib/galmee/eth-calendar";
import { getPaperLocale } from "@/lib/paper-locale";
import { countCards, listCards, listKebeles } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

type Search = Promise<{ kebele?: string; new?: string; paper?: string; page?: string }>;

/** Season start: gives every farmer a card and prints a whole kebele in one job. Owner and manager only. */
export default async function CardsPage({ searchParams }: { searchParams: Search }) {
  const { profile, tenant } = await getSession();
  if (profile.role === "staff") redirect("/farmers");
  const query = await searchParams;
  const locale = await getPaperLocale();
  const [t, kebeles] = await Promise.all([getTranslations("cards"), listKebeles()]);
  const kebele = kebeles.find((k) => k === query.kebele) ?? "";
  const onlyNew = query.new === "1";
  const today = addisDay();
  const { ready, missing } = await countCards({ kebele, issuedFrom: onlyNew ? today : null });
  const page = cardPage(query.page, ready);
  const filter: CardFilter = { kebele, onlyNew, paper: cardPaperFromParam(query.paper), page };
  const cards = ready > 0 ? await listCards({ kebele, issuedFrom: onlyNew ? today : null, from: (page - 1) * CARDS_PER_PAGE, count: CARDS_PER_PAGE }) : [];
  const pages = cardPageCount(ready);
  const seasonYear = isoToEth(today).year;

  return (
    <div className="grid grid-cols-1 gap-4 print:block">
      <div className="grid gap-4 print:hidden">
        <Link href="/farmers" className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground"><ChevronLeft className="size-4" aria-hidden />{t("back")}</Link>
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("hint")}</p>

        <form className="grid gap-3 rounded-md border bg-card p-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <SelectField name="kebele" label={t("kebele")} defaultValue={kebele} options={[{ value: "", label: t("allKebeles") }, ...kebeles.map((k) => ({ value: k, label: k }))]} />
          <SelectField name="new" label={t("which")} defaultValue={onlyNew ? "1" : ""} options={[{ value: "", label: t("whichAll") }, { value: "1", label: t("whichNew") }]} />
          {filter.paper === "a6" ? <input type="hidden" name="paper" value="a6" /> : null}
          <Button type="submit" variant="outline">{t("show")}</Button>
        </form>

        {missing > 0 ? (
          <section className="grid gap-2 rounded-md border bg-card p-3">
            <p className="font-semibold">{t("missing", { count: missing })}</p>
            <p className="text-sm text-muted-foreground">{t("missingHint")}</p>
            <ActionForm action={prepareCardsAction} submitLabel={t("prepare", { count: missing })}>
              <input type="hidden" name="kebele" value={kebele} />
            </ActionForm>
          </section>
        ) : null}

        {ready > 0 ? (
          <>
            <p className="num text-sm">{t("count", { count: ready })}{pages > 1 ? ` · ${t("pageOf", { page, pages, size: CARDS_PER_PAGE })}` : ""}</p>
            <LinkSwitch
              label={t("paper")}
              options={(["80", "a6"] as const).map((p) => ({ href: cardsHref({ ...filter, paper: p }), text: p === "a6" ? "A6" : "80 mm", current: p === filter.paper }))}
            />
            {pages > 1 ? (
              <LinkSwitch label={t("page")} options={Array.from({ length: pages }, (_, i) => ({ href: cardsHref({ ...filter, page: i + 1 }), text: String(i + 1), current: i + 1 === page }))} />
            ) : null}
            <PaperLang lang={locale} />
            <div><PrintButton label={t("printCount", { count: cards.length })} /></div>
          </>
        ) : null}
      </div>

      {ready === 0 ? (
        <EmptyState icon={IdCard} message={t(onlyNew ? "noNew" : "none")} />
      ) : (
        <FarmerCards
          format={filter.paper}
          cards={cards.map((c) => ({ lang: locale, collector: tenant.name, name: c.name, kebele: c.kebele, farmerNo: c.no, code: c.code, seasonYear }))}
        />
      )}
    </div>
  );
}
