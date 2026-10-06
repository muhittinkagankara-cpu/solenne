"use server";

import { revalidatePath } from "next/cache";
import type { Business } from "@/lib/business";
import { PLANS } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/supabase/server";
import { enforceLimit, restore, usageFor } from "@/lib/usage";

export type PlanState = { status: "idle" | "ok" | "error"; message?: string; id?: string };

/** Admin: change a business's plan / monthly minutes, then re-apply the limit right away. */
export async function updatePlan(_prev: PlanState, form: FormData): Promise<PlanState> {
  if (!(await isAdmin())) return { status: "error", message: "unauthorized" };
  const id = String(form.get("businessId") ?? "");
  const plan = String(form.get("plan") ?? "");
  const minutes = Number(form.get("minutes"));
  if (!PLANS.some((p) => p.id === plan) || !Number.isInteger(minutes) || minutes < 0 || minutes > 100000) {
    return { status: "error", message: "invalid", id };
  }

  const supabase = createAdminClient();
  if (!supabase) return { status: "error", message: "db", id };
  const { data: b, error } = await supabase.from("businesses").update({ plan, monthly_minutes_limit: minutes }).eq("id", id).select("*").single();
  if (error || !b) return { status: "error", message: "db", id };

  // Lift or apply the limit immediately instead of waiting for the next call / cron.
  const business = b as Business;
  const usage = await usageFor(business);
  if (business.suspended_at && usage.ratio < 1) await restore(business);
  else if (!business.suspended_at && usage.ratio >= 1) await enforceLimit(business);

  revalidatePath("/yonetim");
  return { status: "ok", id };
}
