"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/actions/coffee";
import { creditBonus } from "@/server/dal/bonus";
import { getSession } from "@/server/dal/session";
import { idSchema } from "@/server/validation";

/** The bonus of a season that is over becomes due on every farmer's account; sent twice it adds nothing. */
export async function creditBonusAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { profile } = await getSession();
  if (profile.role === "staff") return { error: "not_allowed" };
  const season = idSchema.safeParse(String(formData.get("season") ?? ""));
  if (!season.success) return { error: "form" };
  const result = await creditBonus(season.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  return { done: true };
}
