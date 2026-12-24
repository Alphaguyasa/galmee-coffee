/** Messages to farmers from the buyer's own phone: today's prices, money that is waiting, and coffee still expected for a loan. */
import { shareAmount } from "@/lib/galmee/balance-share";
import { formatEthDay, type EthLang } from "@/lib/galmee/eth-calendar";
import type { PhoneMessage, PhoneMessageGroup } from "@/lib/galmee/phone-messages";

export const MESSAGE_LANGS = ["am", "om", "en"] as const;
export const ABOUT = ["money", "prices", "loan", "come"] as const;
export type About = (typeof ABOUT)[number];
export type FarmerForMessage = { id: string; no: number; name: string; kebele: string; phone: string | null; due: number };
export type PriceForMessage = { name: string; price: number };

type Words = { prices: (b: string, day: string) => string; price: (grade: string, amount: string) => string; bring: string; money: (b: string, amount: string) => string; card: (no: number) => string; loan: (b: string, amount: string) => string; deliver: string; come: (b: string) => string };
const WORDS: Record<EthLang, Words> = {
  am: { prices: (b, d) => `${b}፦ የዛሬ የቡና ዋጋ ${d}።`, price: (g, a) => `${g} ${a} ብር በኪሎ`, bring: "ቡናዎን ይዘው ይምጡ። እናመሰግናለን።", money: (b, a) => `${b}፦ የቡና ሒሳብዎ ${a} ብር ይጠብቅዎታል። ሲመቸዎት መጥተው ይውሰዱ።`, card: (n) => `የካርድ ቁ. ${n}።`, loan: (b, a) => `${b}፦ ከወሰዱት ብድር ${a} ብር ቀሪ አለ።`, deliver: "ቡና ሲያስረክቡ ከሒሳብዎ ይቀነሳል። እናመሰግናለን።", come: (b) => `${b}፦ በዚህ ወቅት ቡናዎን አላየንም። ሚዛናችን ክፍት ነው፤ መጥተው ቢያዩን ደስ ይለናል።` },
  om: { prices: (b, d) => `${b}: gatii bunaa har'aa, ${d}.`, price: (g, a) => `${g} kg tokko birrii ${a}`, bring: "Buna keessan fidaa kottaa. Galatoomaa.", money: (b, a) => `${b}: herregni buna keessanii birrii ${a} isin eega. Yeroo isinitti tolu kottaa fudhadhaa.`, card: (n) => `Lakk. kaardii ${n}.`, loan: (b, a) => `${b}: liqii fudhattan irraa birrii ${a} hafeera.`, deliver: "Yommuu buna fiddan herrega keessan irraa hir'ata. Galatoomaa.", come: (b) => `${b}: waqtii kana buna keessan hin argine. Madaaliin keenya banaa dha; yoo dhuftan nu gammachiisa.` },
  en: { prices: (b, d) => `${b}: today's coffee prices, ${d}.`, price: (g, a) => `${g} ${a} birr a kilo`, bring: "Bring your coffee. Thank you.", money: (b, a) => `${b}: ${a} birr for your coffee is waiting for you. Come and take it when it suits you.`, card: (n) => `Card no. ${n}.`, loan: (b, a) => `${b}: ${a} birr of your advance is still open.`, deliver: "It is taken off when you bring coffee. Thank you.", come: (b) => `${b}: we have missed your coffee this season. Our scale is open and we would be glad to see you.` },
};

const clip = (s: string) => (s.trim().length > 60 ? `${s.trim().slice(0, 59)}…` : s.trim());

export function farmerMessage(about: About, business: string, lang: EthLang, today: string, f: FarmerForMessage, prices: readonly PriceForMessage[]): PhoneMessage | null {
  const w = WORDS[lang];
  const base = { name: f.name, phone: f.phone };
  if (about === "prices") {
    if (prices.length === 0) return null;
    // Another price on the same day is another message.
    return { ...base, key: `prices:${f.id}:${today}:${prices.map((p) => p.price).join("/")}`, detail: `#${f.no}`, text: [w.prices(clip(business), formatEthDay(today, lang, false)), `${prices.map((p) => w.price(p.name, shareAmount(p.price))).join(", ")}.`, w.bring].join(" ") };
  }
  // Once a month is enough; more would only annoy.
  if (about === "come") return { ...base, key: `come:${f.id}:${today.slice(0, 7)}`, detail: `#${f.no}`, text: [w.come(clip(business)), w.card(f.no)].join(" ") };
  const amount = Math.abs(f.due);
  if (about === "money" ? !(f.due > 0) : !(f.due < 0)) return null;
  return {
    ...base,
    key: `${about}:${f.id}:${amount}:${today.slice(0, 7)}`,
    detail: `#${f.no} · ${shareAmount(amount)}`,
    text: about === "money" ? [w.money(clip(business), shareAmount(amount)), w.card(f.no)].join(" ") : [w.loan(clip(business), shareAmount(amount)), w.card(f.no), w.deliver].join(" "),
  };
}

/** One group per kebele, because farmers of one kebele come together; the most money first within it, otherwise by name. */
export function farmerGroups(about: About, business: string, lang: EthLang, today: string, farmers: readonly FarmerForMessage[], prices: readonly PriceForMessage[]): PhoneMessageGroup[] {
  const groups = new Map<string, PhoneMessage[]>();
  const ordered = [...farmers].sort((a, b) => a.kebele.localeCompare(b.kebele) || (about === "prices" || about === "come" ? 0 : Math.abs(b.due) - Math.abs(a.due)) || a.name.localeCompare(b.name));
  for (const f of ordered) {
    const m = farmerMessage(about, business, lang, today, f, prices);
    if (m) groups.set(f.kebele, [...(groups.get(f.kebele) ?? []), m]);
  }
  return [...groups].map(([title, rows]) => ({ title, rows }));
}
