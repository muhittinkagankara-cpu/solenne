"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { COLLECT_OPTIONS, buildAssistantConfig, type SetupAnswers } from "@/lib/assistant-template";
import { getBusinessFor } from "@/lib/business";
import { canAccessCalendar } from "@/lib/google-calendar";
import { getSector } from "@/lib/sectors";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/server";
import { assistantTag, createVapiAssistant, updateVapiAssistant } from "@/lib/vapi";

export type SetupState = { status: "idle" | "error"; error?: "auth" | "invalid" | "hours" | "calendar" | "vapi" | "db" };

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLOT_MINUTES = [15, 20, 30, 45, 60, 90, 120];

function text(form: FormData, name: string, max: number) {
  const v = String(form.get(name) ?? "").trim().slice(0, max);
  return v || null;
}

/**
 * Saves the owner's setup and creates (first time) or updates their own Vapi
 * assistant. One business — and one assistant — per signed-in owner. With a
 * Google Calendar id, the assistant gets booking tools for that calendar.
 */
export async function saveSetup(_prev: SetupState, form: FormData): Promise<SetupState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", error: "auth" };

  const sector = getSector(String(form.get("sector") ?? ""));
  const name = text(form, "name", 120);
  if (!sector || !name) return { status: "error", error: "invalid" };

  const openTime = String(form.get("openTime") ?? "09:00");
  const closeTime = String(form.get("closeTime") ?? "18:00");
  const openDays = form.getAll("openDays").map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7);
  const slotMinutes = Number(form.get("slotMinutes") ?? 30);
  if (!HHMM.test(openTime) || !HHMM.test(closeTime) || openTime >= closeTime || !SLOT_MINUTES.includes(slotMinutes)) {
    return { status: "error", error: "hours" };
  }

  const calendarId = text(form, "calendarId", 254)?.toLowerCase() ?? null;
  if (calendarId && !(await canAccessCalendar(calendarId))) return { status: "error", error: "calendar" };

  const type = String(form.get("type") ?? "");
  const answers: SetupAnswers = {
    name,
    sector: sector.slug,
    businessType: sector.types.some((t) => t.value === type) ? type : null,
    city: text(form, "city", 80),
    address: text(form, "address", 300),
    hours: text(form, "hours", 300),
    services: text(form, "services", 2000),
    extraInfo: text(form, "extra", 2000),
    collect: form.getAll("collect").map(String).filter((c) => COLLECT_OPTIONS.some((o) => o.value === c)),
    calendarId,
    slotMinutes,
    openDays,
    openTime,
    closeTime,
  };

  const supabase = createAdminClient();
  if (!supabase) return { status: "error", error: "db" };

  // Save first: the business id routes the assistant's calendar tool calls.
  const { data: saved, error: dbError } = await supabase
    .from("businesses")
    .upsert(
      {
        owner_id: user.id,
        name: answers.name,
        sector: answers.sector,
        business_type: answers.businessType,
        city: answers.city,
        address: answers.address,
        hours: answers.hours,
        services: answers.services,
        extra_info: answers.extraInfo,
        collect_fields: answers.collect,
        calendar_id: calendarId,
        appointment_minutes: slotMinutes,
        open_days: openDays,
        open_time: openTime,
        close_time: closeTime,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "owner_id" },
    )
    .select("id")
    .single();
  if (dbError || !saved) {
    console.error("[setup] save failed", dbError?.message);
    return { status: "error", error: "db" };
  }

  const config = buildAssistantConfig(answers, { businessId: saved.id });
  const existing = await getBusinessFor(user.id);
  let assistantId = existing?.vapi_assistant_id ?? null;

  if (assistantId) {
    const { error } = await updateVapiAssistant(assistantId, config);
    if (error) return { status: "error", error: "vapi" };
  } else {
    const { id, error } = await createVapiAssistant(config);
    if (error || !id) return { status: "error", error: "vapi" };
    assistantId = id;
    const { error: linkError } = await supabase.from("businesses").update({ vapi_assistant_id: id }).eq("id", saved.id);
    if (linkError) return { status: "error", error: "db" };
  }

  // Show the new prompt/greeting immediately instead of the cached copy.
  updateTag(assistantTag(assistantId));
  redirect("/agents?kaydedildi=1");
}
