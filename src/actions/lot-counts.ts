"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/actions/coffee";
import { countLot } from "@/server/dal/lot-counts";
import { getSession } from "@/server/dal/session";
import { formToObject, lotCountSchema } from "@/server/validation";

/** Everybody who stands at the scale may weigh a lot again; the count says who did. */
export async function countLotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getSession();
  const kg = String(formData.get("kg") ?? "").trim();
  const parsed = lotCountSchema.safeParse(formToObject(formData, ["lot", "kg", "note", "clientRef"]));
  if (!kg || !parsed.success) return { error: "bad_kg" };
  const result = await countLot(parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/stock");
  revalidatePath(`/stock/lot/${parsed.data.lot}`);
  return { done: true };
}
