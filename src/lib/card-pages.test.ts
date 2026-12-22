import { describe, expect, it } from "vitest";
import { CARDS_PER_PAGE, cardPage, cardPageCount, cardsHref } from "./card-pages";

describe("farmer card print pages", () => {
  it("splits a kebele into pages of cards", () => {
    expect([0, 1, CARDS_PER_PAGE, CARDS_PER_PAGE + 1, 1000].map(cardPageCount)).toEqual([1, 1, 1, 2, 17]);
  });

  it("keeps the page inside the range", () => {
    expect(cardPage(undefined, 130)).toBe(1);
    expect(cardPage("3", 130)).toBe(3);
    expect(cardPage("9", 130)).toBe(3);
    for (const bad of ["0", "-1", "x", "1e3"]) expect(cardPage(bad, 130)).toBe(1);
  });

  it("writes only the choices that differ from the default", () => {
    expect(cardsHref({ kebele: "", onlyNew: false, paper: "80", page: 1 })).toBe("/cards");
    const href = cardsHref({ kebele: "ጨርጨር 01 & 02", onlyNew: true, paper: "a6", page: 2 });
    const query = new URLSearchParams(href.split("?")[1]);
    expect(Object.fromEntries(query)).toEqual({ kebele: "ጨርጨር 01 & 02", new: "1", paper: "a6", page: "2" });
  });
});
