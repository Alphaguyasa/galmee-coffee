import { describe, expect, it } from "vitest";
import { placeText, plotCover, plotsGeoJson, readPlace } from "./plots";

describe("where coffee grows", () => {
  it.each([
    ["7.0612345, 38.4765432"], ["38.4765432 7.0612345"], ["7.0612345° N, 38.4765432° E"], [" 7.0612345 / 38.4765432 "],
  ])("reads %s", (typed) => expect(readPlace(typed)).toEqual({ lat: 7.061235, lng: 38.476543 }));

  it.each([[""], ["7.06"], ["51.5, -0.12"], ["7, 38, 12"], ["0, 0"], ["by the river"]])("refuses %s", (typed) => expect(readPlace(typed)).toBeNull());

  it("says for how much of a lot the field is known, and never all when some is missing", () => {
    const farmers = [{ farmerId: "a", kg: 999.9 }, { farmerId: "b", kg: 0.1 }];
    expect(plotCover(farmers, [{ farmerId: "a" }, { farmerId: "a" }, { farmerId: "x" }])).toEqual({ farmers: 2, withPlot: 1, percent: 99.9 });
    expect(plotCover(farmers, [{ farmerId: "a" }, { farmerId: "b" }]).percent).toBe(100);
    expect(plotCover([], [])).toEqual({ farmers: 0, withPlot: 0, percent: 0 });
  });

  it("puts longitude first in the file, as the format wants, and leaves out farmers of other lots", () => {
    const plot = { id: "1", farmerId: "a", name: "River", lat: 7.1, lng: 38.5, hectares: null, accuracy: 8 };
    const file = plotsGeoJson([{ farmerId: "a", no: 7, name: "Abdi", kebele: "Wonsho" }], [plot, { ...plot, farmerId: "z" }]);
    expect(file.features).toEqual([{ type: "Feature", geometry: { type: "Point", coordinates: [38.5, 7.1] }, properties: { ProducerName: "Abdi", ProducerCountry: "ET", ProductionPlace: "Wonsho, River", FarmerNumber: 7 } }]);
    expect(placeText(plot)).toBe("7.100000, 38.500000");
  });
});
