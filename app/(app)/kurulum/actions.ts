"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { COLLECT_OPTIONS, buildAssistantConfig, type SetupAnswers } from "@/lib/assistant-template";
import { getBusinessFor } from "@/lib/business";
import { getSector } from "@/lib/sectors";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/server";
import { assistantTag, createVapiAssistant, updateVapiAssistant } from "@/lib/vapi";

export type SetupState = { status: "idle" | "error"; error?: "auth" | "invalid" | "vapi" | "db" };

function text(form: FormData, name: string, max: number) {
  const v = String(form.get(name) ?? "").trim().slice(0, max);
  return v || null;
}

/**
 * Saves the owner's setup and creates (first time) or updates their own Vapi
 * assistant. One business — and one assistant — per signed-in owner.
 */
export async function saveSetup(_prev: SetupState, form: FormData): Promise<SetupState> {
  const user = await getCurrentUser();
  if (!user) return { status: "error", error: "auth" };

  const sector = getSector(String(form.get("sector") ?? ""));
  const name = text(form, "name", 120);
  if (!sector || !name) return { status: "error", error: "invalid" };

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
  };

  const config = buildAssistantConfig(answers);
  const existing = await getBusinessFor(user.id);
  let assistantId = existing?.vapi_assistant_id ?? null;

  if (assistantId) {
    const { error } = await updateVapiAssistant(assistantId, config);
    if (error) return { status: "error", error: "vapi" };
  } else {
    const { id, error } = await createVapiAssistant(config);
    if (error || !id) return { status: "error", error: "vapi" };
    assistantId = id;
  }

  const supabase = createAdminClient();
  if (!supabase) return { status: "error", error: "db" };
  const { error: dbError } = await supabase.from("businesses").upsert(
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
      vapi_assistant_id: assistantId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "owner_id" },
  );
  if (dbError) {
    console.error("[setup] save failed", dbError.message);
    return { status: "error", error: "db" };
  }

  // Show the new prompt/greeting immediately instead of the cached copy.
  updateTag(assistantTag(assistantId));
  redirect("/agents?kaydedildi=1");
}
