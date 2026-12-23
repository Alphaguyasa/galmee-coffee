import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { originSheets } from "@/lib/lot-origin";
import { buildXlsx } from "@/lib/xlsx";
import { getLot } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** Where a lot comes from, as an Excel file for the buyer: farmers, kebeles and kilos, no money. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await getSession();
  const id = z.uuid().safeParse((await params).id);
  const lot = id.success ? await getLot(id.data) : null;
  if (!lot) return new Response(null, { status: 404 });
  const t = await getTranslations("lotPage");
  const sheets = originSheets(lot, lot.origin, {
    lot: t("lot"), grade: t("grade"), kebele: t("kebele"), farmers: t("farmers"), share: t("share"), number: t("number"), name: t("name"), weighings: t("weighings"), kg: t("kg"), byKebele: t("byKebele"), byFarmer: t("byFarmer"),
  });
  return new Response(buildXlsx(sheets).buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="lot-${lot.code.replace(/[^\w-]+/g, "_")}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
