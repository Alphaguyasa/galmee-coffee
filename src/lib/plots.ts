/** Where coffee grows: points an exporter hands on. */
export type Plot = { id: string; farmerId: string; name: string | null; lat: number; lng: number; hectares: number | null; accuracy: number | null };

const inside = (lat: number, lng: number) => lat >= 3 && lat <= 15 && lng >= 32.9 && lng <= 48.1; // Ethiopia, as in the database
const six = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * "7.061234, 38.476543" as a phone or a map gives it, also with N and E or a degree sign. The wrong way round is turned: in
 * Ethiopia the two numbers cannot be mixed up. Null when it is no place in Ethiopia.
 */
export function readPlace(typed: string): { lat: number; lng: number } | null {
  const numbers = typed.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (numbers.length !== 2) return null;
  const [a, b] = numbers;
  if (inside(a, b)) return { lat: six(a), lng: six(b) };
  if (inside(b, a)) return { lat: six(b), lng: six(a) };
  return null;
}

export const placeText = (p: { lat: number; lng: number }) => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;

export type PlotCover = { farmers: number; withPlot: number; /** Share of the lot's kilos whose field is known, one decimal, never rounded up to all. */ percent: number };

export function plotCover(farmers: readonly { farmerId: string; kg: number }[], plots: readonly Pick<Plot, "farmerId">[]): PlotCover {
  const known = new Set(plots.map((p) => p.farmerId));
  const all = farmers.reduce((g, f) => g + Math.round(f.kg * 1000), 0);
  const have = farmers.filter((f) => known.has(f.farmerId));
  const g = have.reduce((n, f) => n + Math.round(f.kg * 1000), 0);
  return { farmers: farmers.length, withPlot: have.length, percent: all > 0 ? Math.floor((g / all) * 1000) / 10 : 0 };
}

/** One point per field, with the names of the properties buyers in the EU load into their own system. */
export function plotsGeoJson(farmers: readonly { farmerId: string; no: number; name: string; kebele: string }[], plots: readonly Plot[]) {
  const byFarmer = new Map(farmers.map((f) => [f.farmerId, f]));
  return {
    type: "FeatureCollection" as const,
    features: plots.flatMap((p) => {
      const f = byFarmer.get(p.farmerId);
      if (!f) return [];
      return [
        {
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: [p.lng, p.lat] },
          properties: { ProducerName: f.name, ProducerCountry: "ET", ProductionPlace: [f.kebele, p.name].filter(Boolean).join(", "), ...(p.hectares === null ? {} : { Area: p.hectares }), FarmerNumber: f.no },
        },
      ];
    }),
  };
}
