import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { FarmerImportForm } from "@/components/coffee/farmer-import-form";
import { listKnownFarmers } from "@/server/dal/coffee";
import { getSession } from "@/server/dal/session";

/** Add a farmer list from Excel or Google Sheets (saved as CSV). Owner and manager only. */
export default async function ImportFarmersPage() {
  const { profile } = await getSession();
  if (profile.role === "staff") redirect("/farmers");
  const [t, known] = await Promise.all([getTranslations("farmerImport"), listKnownFarmers()]);

  return (
    <div className="grid max-w-md min-w-0 gap-4">
      <h1 className="text-[1.5625rem] leading-tight font-bold">{t("title")}</h1>
      <p>{t("intro")}</p>
      <p className="text-sm text-muted-foreground">{t("format")}</p>
      <FarmerImportForm known={known} />
    </div>
  );
}
