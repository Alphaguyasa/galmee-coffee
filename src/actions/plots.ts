"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/actions/coffee";
import { readPlace } from "@/lib/plots";
import { addPlot, removePlot } from "@/server/dal/plots";
import { getSession } from "@/server/dal/session";
import { formToObject, plotSchema, removePlotSchema } from "@/server/validation";

export async function addPlotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await getSession();
  const parsed = plotSchema.safeParse(formToObject(formData, ["farmer", "place", "hectares", "name", "accuracy", "clientRef"]));
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "hectares" ? "bad_size" : "form" };
  const { place, ...rest } = parsed.data;
  const at = readPlace(place);
  if (!at) return { error: "bad_place" };
  const result = await addPlot({ ...rest, ...at });
  if (!result.ok) return { error: result.error };
  revalidatePath(`/farmers/${rest.farmer}`);
  return { done: true };
}

export async function removePlotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { profile } = await getSession();
  if (profile.role === "staff") return { error: "not_allowed" };
  const parsed = removePlotSchema.safeParse(formToObject(formData, ["farmer", "plot"]));
  if (!parsed.success) return { error: "form" };
  const result = await removePlot(parsed.data.plot);
  if (!result.ok) return { error: result.error };
  revalidatePath(`/farmers/${parsed.data.farmer}`);
  return { done: true };
}
