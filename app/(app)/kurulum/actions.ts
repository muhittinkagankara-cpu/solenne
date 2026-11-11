"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { COLLECT_OPTIONS, buildAssistantConfig, type SetupAnswers } from "@/lib/assistant-template";
import { getBusinessFor } from "@/lib/business";
import { canAccessCalendar } from "@/lib/google-calendar";
import { toE164TR } from "@/lib/phone";
import { connectLine } from "@/lib/phone-line";
import { getSector } from "@/lib/sectors";
import { isAllowedTransferNumber } from "@/lib/transfer";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/server";
import { assistantTag, createVapiAssistant, updateVapiAssistant } from "@/lib/vapi";

export type SetupState = {
  status: "idle" | "error";
  error?: "auth" | "invalid" | "hours" | "calendar" | "vapi" | "db" | "transfer" | "line-incomplete" | "line-number" | "line-server" | "line-password" | "line-vapi";
};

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

  // Own phone line (SIP) — all of number/server/username, or none.
  const lineNumberRaw = text(form, "lineNumber", 40);
  const sipServer = text(form, "sipServer", 200);
  const sipUsername = text(form, "sipUsername", 120);
  const sipPassword = String(form.get("sipPassword") ?? "").slice(0, 200);
  const wantsLine = Boolean(lineNumberRaw || sipServer || sipUsername || sipPassword);
  if (wantsLine && !(lineNumberRaw && sipServer && sipUsername)) return { status: "error", error: "line-incomplete" };
  const lineNumber = lineNumberRaw ? toE164TR(lineNumberRaw) : null;
  if (wantsLine && !lineNumber) return { status: "error", error: "line-number" };
  if (calendarId && !(await canAccessCalendar(calendarId))) return { status: "error", error: "calendar" };

  // Human handoff: the clinic's own phone and when calls may be transferred to it. Empty phone = no transfers.
  const transferRaw = text(form, "transferPhone", 40);
  const transferPhone = transferRaw ? toE164TR(transferRaw) : null;
  const transferDays = form.getAll("transferDays").map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7);
  const transferFrom = String(form.get("transferFrom") ?? "09:00");
  const transferTo = String(form.get("transferTo") ?? "18:00");
  // Transferring to the assistant's own line would loop the call back to it.
  if (transferRaw && (!isAllowedTransferNumber(transferPhone) || transferPhone === lineNumber ||transferDays.length === 0 || !HHMM.test(transferFrom) || !HHMM.test(transferTo) || transferFrom >= transferTo)) {
    return { status: "error", error: "transfer" };
  }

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
    transferPhone,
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
        transfer_phone: transferPhone,
        ...(transferPhone ? { transfer_days: transferDays, transfer_from: transferFrom, transfer_to: transferTo } : {}),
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
    // While over the monthly limit the assistant runs the short "can't help"
    // config; the saved details apply automatically when the limit lifts.
    if (!existing?.suspended_at) {
      const { error } = await updateVapiAssistant(assistantId, config);
      if (error) return { status: "error", error: "vapi" };
    }
  } else {
    const { id, error } = await createVapiAssistant(config);
    if (error || !id) return { status: "error", error: "vapi" };
    assistantId = id;
    const { error: linkError } = await supabase.from("businesses").update({ vapi_assistant_id: id }).eq("id", saved.id);
    if (linkError) return { status: "error", error: "db" };
  }

  if (wantsLine && lineNumber && sipServer && sipUsername) {
    const { ids, error } = await connectLine(
      { number: lineNumber, server: sipServer, username: sipUsername, password: sipPassword, assistantId, label: answers.name },
      { credentialId: existing?.vapi_sip_credential_id ?? null, phoneNumberId: existing?.vapi_phone_number_id ?? null },
    );
    if (error || !ids) return { status: "error", error: error === "server" ? "line-server" : error === "password" ? "line-password" : "line-vapi" };
    const { error: lineDbError } = await supabase
      .from("businesses")
      .update({
        phone_number: lineNumber,
        sip_server: sipServer,
        sip_username: sipUsername,
        vapi_sip_credential_id: ids.credentialId,
        vapi_phone_number_id: ids.phoneNumberId,
      })
      .eq("id", saved.id);
    if (lineDbError) return { status: "error", error: "db" };
  }

  // Show the new prompt/greeting immediately instead of the cached copy.
  updateTag(assistantTag(assistantId));
  // With a phone line, stay here so the owner sees what to give their carrier.
  redirect(wantsLine ? "/kurulum?kaydedildi=1#hat" : "/agents?kaydedildi=1");
}
