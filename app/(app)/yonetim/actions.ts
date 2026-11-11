"use server";

import { revalidatePath, updateTag } from "next/cache";
import { answersFromBusiness, buildAssistantConfig } from "@/lib/assistant-template";
import type { Business } from "@/lib/business";
import { saveCall } from "@/lib/call-store";
import { PLANS } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdmin } from "@/lib/supabase/server";
import { enforceLimit, restore, usageFor } from "@/lib/usage";
import { assistantTag, fetchVapiAssistantRaw, fetchVapiCall, listVapiCalls, toRow, updateVapiAssistant } from "@/lib/vapi";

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

export type MaintenanceState = { status: "idle" | "ok" | "error"; message?: string; counts?: Record<string, number> };

/**
 * Admin, one-off: copy what Vapi still has (its plan's history window, ~14
 * days) into our `calls` table — each business's assistant, the house
 * assistant, and outbound calls known from `call_usage`. Safe to repeat.
 */
export async function importVapiHistory(): Promise<MaintenanceState> {
  if (!(await isAdmin())) return { status: "error", message: "unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { status: "error", message: "db" };

  const { data: businesses } = await supabase.from("businesses").select("id, vapi_assistant_id").not("vapi_assistant_id", "is", null);
  const targets: { businessId: string | null; assistantId: string }[] = (businesses ?? []).map((b) => ({ businessId: b.id as string, assistantId: b.vapi_assistant_id as string }));
  if (process.env.VAPI_ASSISTANT_ID) targets.push({ businessId: null, assistantId: process.env.VAPI_ASSISTANT_ID });

  const counts = { assistants: 0, inbound: 0, outbound: 0, failed: 0 };
  for (const t of targets) {
    const calls = await listVapiCalls(t.assistantId);
    if (!calls) {
      counts.failed++;
      continue;
    }
    counts.assistants++;
    for (const c of calls) {
      if (c.status && c.status !== "ended") continue;
      const ok = await saveCall(toRow(c), { businessId: t.businessId, direction: "inbound", structuredData: c.analysis?.structuredData ?? null, endedAt: c.endedAt ?? null });
      if (ok) counts.inbound++;
      else counts.failed++;
    }
  }

  // Outbound calls ran on inline assistants; find them through the usage log.
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [{ data: usage }, { data: reminders }, { data: offers }] = await Promise.all([
    supabase.from("call_usage").select("call_id, business_id").eq("direction", "outbound").gte("started_at", since),
    supabase.from("appointments").select("reminder_call_id").not("reminder_call_id", "is", null),
    supabase.from("waitlist").select("offer_call_id").not("offer_call_id", "is", null),
  ]);
  const offerIds = new Set((offers ?? []).map((o) => o.offer_call_id as string));
  const reminderIds = new Set((reminders ?? []).map((r) => r.reminder_call_id as string));
  for (const u of usage ?? []) {
    const c = await fetchVapiCall(u.call_id as string);
    if (!c) continue; // already outside Vapi's history window
    const kind = offerIds.has(c.id) ? "waitlist_offer" : reminderIds.has(c.id) ? "reminder" : undefined;
    const ok = await saveCall(toRow(c, kind), { businessId: u.business_id as string, direction: "outbound", structuredData: c.analysis?.structuredData ?? null, endedAt: c.endedAt ?? null });
    if (ok) counts.outbound++;
    else counts.failed++;
  }

  revalidatePath("/yonetim");
  return { status: counts.failed ? "error" : "ok", counts };
}

/**
 * Admin: rebuild every business's assistant from its saved setup, so existing
 * assistants pick up new tools, prompt rules and server messages. Each
 * assistant's current Vapi config is first saved to `assistant_backups`; an
 * assistant whose backup can't be written is left untouched. Assistants paused
 * by the usage limit are backed up but not rebuilt — they get the new config
 * when the limit lifts.
 */
export async function rebuildAssistants(): Promise<MaintenanceState> {
  if (!(await isAdmin())) return { status: "error", message: "unauthorized" };
  const supabase = createAdminClient();
  if (!supabase) return { status: "error", message: "db" };

  const { data } = await supabase.from("businesses").select("*").not("vapi_assistant_id", "is", null);
  const counts = { rebuilt: 0, backedUp: 0, skippedSuspended: 0, failed: 0 };
  for (const b of (data ?? []) as Business[]) {
    const assistantId = b.vapi_assistant_id!;
    const current = await fetchVapiAssistantRaw(assistantId);
    if (!current) {
      counts.failed++;
      continue;
    }
    const { error: backupError } = await supabase.from("assistant_backups").insert({ business_id: b.id, assistant_id: assistantId, reason: "rebuild", config: current });
    if (backupError) {
      console.error("[admin] backup failed", b.id, backupError.message);
      counts.failed++;
      continue;
    }
    counts.backedUp++;
    if (b.suspended_at) {
      counts.skippedSuspended++;
      continue;
    }
    const { error } = await updateVapiAssistant(assistantId, buildAssistantConfig(answersFromBusiness(b), { businessId: b.id }));
    if (error) {
      console.error("[admin] rebuild failed", b.id, error);
      counts.failed++;
      continue;
    }
    updateTag(assistantTag(assistantId));
    counts.rebuilt++;
  }

  revalidatePath("/yonetim");
  return { status: counts.failed ? "error" : "ok", counts };
}
