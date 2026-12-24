// @vitest-environment jsdom
/**
 * Accessibility check for the coffee form parts: the shared day and select fields and the cherry purchase form, rendered the
 * way their pages render them, in all three languages, through axe-core's WCAG
 * 2.1 A/AA rules (labels, names, ids, roles). Colour contrast is checked on
 * the tokens by src/lib/galmee/contrast.test.ts.
 */
import { createElement, type FC, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import am from "../../messages/am.json";
import en from "../../messages/en.json";
import om from "../../messages/om.json";
import { axeViolations } from "@/lib/galmee/a11y-check";
import { DateField, SelectField } from "./coffee/fields";
import { PurchaseForm } from "./coffee/purchase-form";

// Forms post to server actions and use the app router; the check only renders them.
vi.mock("@/actions/coffee", () => ({ addFarmerAction: async () => undefined, updateFarmerAction: async () => undefined, recordPurchaseAction: async () => undefined, syncPurchaseAction: async () => undefined, recordAdvanceAction: async () => undefined, voidEntryAction: async () => undefined, closeLotAction: async () => undefined, dispatchLotAction: async () => undefined, addGradeAction: async () => undefined, updateGradeAction: async () => undefined, addSeasonAction: async () => undefined, updateSeasonAction: async () => undefined, importFarmersAction: async () => undefined }));
vi.mock("@/actions/plots", () => ({ addPlotAction: async () => undefined, syncPlotAction: async () => ({ ok: true }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, refresh() {}, replace() {} }), usePathname: () => "/" }));

const MESSAGES = { en, am, om } as const;
const LANGS = ["en", "am", "om"] as const;
const Intl = NextIntlClientProvider as unknown as FC<{ locale: string; messages: object; timeZone: string; children?: ReactNode }>;

const cases: [string, () => ReactElement][] = [
  ["DateField", () => createElement(DateField, { name: "day", label: "Day", defaultValue: "2026-12-21" })],
  ["SelectField", () => createElement(SelectField, { name: "kind", label: "Kind", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] })],
  [
    "PurchaseForm",
    () =>
      createElement(PurchaseForm, {
        farmers: [{ id: "f1", no: 12, name: "Abdi Hussen", kebele: "Gidame", phone: null }],
        grades: [{ id: "g1", code: "R", name: "Red cherry", defaultPrice: 9000 }],
        todays: { day: "2026-12-23", rows: [] }, owner: { userId: "u1", tenantId: "t1" },
      }),
  ],
];

const render = (el: ReactElement, lang: (typeof LANGS)[number]) =>
  renderToStaticMarkup(createElement(Intl, { locale: lang, messages: MESSAGES[lang], timeZone: "Africa/Addis_Ababa" }, el));

describe("coffee forms pass axe (WCAG 2.1 A/AA, contrast checked on the tokens)", () => {
  for (const [name, el] of cases) {
    it(name, async () => {
      for (const lang of LANGS) {
        const html = render(el(), lang);
        expect(html, `${name} (${lang}) renders a field`).toMatch(/<(input|select|textarea)\b/);
        expect(await axeViolations(html, lang), `${name} (${lang})`).toEqual([]);
      }
    });
  }
});
