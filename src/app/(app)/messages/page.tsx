import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, MessageSquareText } from "lucide-react";
import { EmptyState } from "@/components/galmee/empty-state";
import { PhoneMessages } from "@/components/galmee/phone-messages";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { addisToday } from "@/lib/day";
import { ABOUT, farmerGroups, MESSAGE_LANGS, type About } from "@/lib/farmer-messages";
import { getPaperLocale } from "@/lib/paper-locale";
import { cn } from "@/lib/utils";
import { listGrades, searchFarmers } from "@/server/dal/coffee";
import { getQuietFarmers } from "@/server/dal/season-report";
import { getSession } from "@/server/dal/session";

const LANG_NAMES = { am: "አማርኛ", om: "Afaan Oromoo", en: "English" } as const;
const INTRO = { money: "moneyIntro", prices: "pricesIntro", loan: "loanIntro", come: "comeIntro" } as const;
const NONE = { money: "noneMoney", prices: "nonePrices", loan: "noneLoan", come: "noneCome" } as const;

/** Written and ready, sent from the clerk's own phone one tap at a time. Open loans are for the owner and managers. */
export default async function FarmerMessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, { tenant, profile, userId }, { rows }, grades, t, locale, paperLang] = await Promise.all([searchParams, getSession(), searchFarmers("", true), listGrades(true), getTranslations("farmerMessages"), getLocale() as Promise<Locale>, getPaperLocale()]);
  const topics = ABOUT.filter((a) => (a !== "loan" && a !== "come") || profile.role !== "staff");
  const about: About = topics.find((a) => a === sp.about) ?? "money";
  const lang = MESSAGE_LANGS.find((l) => l === sp.lang) ?? paperLang;
  const today = addisToday();
  const prices = grades.filter((g) => g.defaultPrice > 0).map((g) => ({ name: g.name, price: g.defaultPrice }));
  const quiet = about === "come" ? new Set((await getQuietFarmers(today)).rows.map((f) => f.id)) : null;
  const people = quiet ? rows.filter((f) => quiet.has(f.id)) : rows;
  const groups = farmerGroups(about, tenant.name, lang, today, people.filter((f) => f.active), prices);
  // The prices go to everybody, so one kebele at a time; the other lists are short.
  const kebeles = about === "prices" ? groups.map((g) => g.title) : [];
  const kebele = kebeles.find((k) => k === sp.kebele) ?? kebeles[0];
  const shown = about === "prices" ? groups.filter((g) => g.title === kebele) : groups;
  const href = (p: { about?: string; lang?: string; kebele?: string }) => `/messages?${new URLSearchParams({ about: p.about ?? about, lang: p.lang ?? lang, ...(p.kebele ?? (p.about ? undefined : kebele) ? { kebele: p.kebele ?? kebele ?? "" } : {}) })}`;
  const chip = (on: boolean) => cn(buttonVariants({ variant: on ? "default" : "outline" }), "h-auto min-h-12 whitespace-normal");

  return (
    <div className="grid max-w-xl grid-cols-1 gap-5">
      <div className="grid gap-1">
        <Link href="/farmers" className="inline-flex min-h-11 items-center gap-1 justify-self-start text-sm text-muted-foreground">
          <ChevronLeft className="size-4" aria-hidden />
          {t("back")}
        </Link>
        <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
      </div>
      <nav aria-label={t("about")} className="flex flex-wrap gap-2">
        {topics.map((a) => (
          <Link key={a} href={href({ about: a })} replace prefetch={false} aria-current={a === about ? "page" : undefined} className={chip(a === about)}>
            {t(a)}
          </Link>
        ))}
      </nav>
      <nav aria-label={t("language")} className="grid gap-1">
        <span className="text-sm text-muted-foreground" aria-hidden>
          {t("language")}
        </span>
        <span className="flex flex-wrap gap-2">
          {MESSAGE_LANGS.map((l) => (
            <Link key={l} href={href({ lang: l })} replace prefetch={false} lang={l} aria-current={l === lang ? "true" : undefined} className={chip(l === lang)}>
              {LANG_NAMES[l]}
            </Link>
          ))}
        </span>
      </nav>
      {kebeles.length > 1 ? (
        <nav aria-label={t("kebele")} className="grid gap-1">
          <span className="text-sm text-muted-foreground" aria-hidden>
            {t("kebele")}
          </span>
          <span className="flex flex-wrap gap-2">
            {kebeles.map((k) => (
              <Link key={k} href={href({ kebele: k })} replace prefetch={false} aria-current={k === kebele ? "true" : undefined} className={chip(k === kebele)}>
                {k}
              </Link>
            ))}
          </span>
        </nav>
      ) : null}
      <p className="text-muted-foreground">{t(INTRO[about])}</p>
      {shown.length === 0 ? <EmptyState icon={MessageSquareText} message={t(NONE[about])} /> : <PhoneMessages groups={shown} scope={`coffee:${tenant.id}:${userId}`} today={today} lang={locale} />}
    </div>
  );
}
