/** Cards on one print page; a big kebele is printed in parts so a cheap phone and printer keep up. */
export const CARDS_PER_PAGE = 60;

export type CardFilter = { kebele: string; onlyNew: boolean; paper: "80" | "a6"; page: number };

export const cardPageCount = (cards: number) => Math.max(1, Math.ceil(cards / CARDS_PER_PAGE));

/** The page asked for in the address, kept between the first and the last. */
export function cardPage(value: string | undefined, cards: number): number {
  const n = /^\d{1,4}$/.test(value ?? "") ? Number(value) : 1;
  return Math.min(Math.max(n, 1), cardPageCount(cards));
}

/** Address of the card print screen for these choices; choices left at their default are not written. */
export function cardsHref({ kebele, onlyNew, paper, page }: CardFilter): string {
  const params = new URLSearchParams();
  if (kebele) params.set("kebele", kebele);
  if (onlyNew) params.set("new", "1");
  if (paper === "a6") params.set("paper", "a6");
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/cards?${query}` : "/cards";
}
