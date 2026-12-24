import { z } from "zod";
import { plotsGeoJson } from "@/lib/plots";
import { getLot } from "@/server/dal/coffee";
import { listPlots } from "@/server/dal/plots";
import { getSession } from "@/server/dal/session";

/** The fields behind a lot as a GeoJSON file, for a buyer who has to name them. Names and places, no money and no phones. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { profile } = await getSession();
  if (profile.role === "staff") return new Response(null, { status: 403 });
  const id = z.uuid().safeParse((await params).id);
  const lot = id.success ? await getLot(id.data) : null;
  const plots = lot ? await listPlots(lot.origin.farmers.map((f) => f.farmerId)) : null;
  if (!lot || !plots) return new Response(null, { status: 404 });
  return new Response(JSON.stringify(plotsGeoJson(lot.origin.farmers, plots)), {
    headers: {
      "Content-Type": "application/geo+json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lot-${lot.code.replace(/[^\w-]+/g, "_")}-fields.geojson"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
