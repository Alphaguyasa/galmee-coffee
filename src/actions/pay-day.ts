"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as dal from "@/server/dal/coffee";
import { getUserId } from "@/server/dal/session";
import { payDaySchema } from "@/server/validation";

export type PayDayAnswer = { farmer: string; error?: string }[];

/** Records a group of payments, each on its own: one that is refused does not hold back the others. Safe to repeat. */
export async function payDayAction(input: unknown): Promise<PayDayAnswer> {
  if (!(await getUserId())) redirect("/login");
  const parsed = payDaySchema.safeParse(input);
  if (!parsed.success) throw new Error("pay_day_input");
  const { method, rows } = parsed.data;
  const answer: PayDayAnswer = [];
  for (const { farmer, amount, clientRef } of rows) {
    const res = await dal.recordAdvance({ farmer, kind: "payment", amount, method, note: "", day: "", clientRef });
    answer.push(res.ok ? { farmer } : { farmer, error: res.error });
  }
  for (const path of ["/", "/pay", "/farmers"]) revalidatePath(path);
  return answer;
}
