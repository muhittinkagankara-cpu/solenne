"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getSector } from "@/lib/sectors";

export type PilotState = { status: "idle" | "ok" | "error"; error?: "invalid" | "consent" | "server" };

const VOLUMES = ["lt50", "50-200", "200-500", "gt500"];
const LANGUAGES = ["tr", "en", "ar", "de", "ru", "fr", "other"];

function text(form: FormData, name: string, max = 200) {
  return String(form.get(name) ?? "").trim().slice(0, max);
}

/** Stores a pilot application from any sector page. Validates server-side; drops obvious bots via a honeypot field. */
export async function submitPilot(_prev: PilotState, form: FormData): Promise<PilotState> {
  // Honeypot: humans never see or fill this field.
  if (text(form, "website")) return { status: "ok" };

  const sector = getSector(text(form, "sector"));
  const business = text(form, "business");
  const contact = text(form, "contact");
  const email = text(form, "email", 254).toLowerCase();
  const type = text(form, "type");
  const volume = text(form, "volume");
  const languages = form.getAll("languages").map(String).filter((l) => LANGUAGES.includes(l));

  if (!sector || !business || !contact || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: "error", error: "invalid" };
  if (form.get("kvkk") !== "on") return { status: "error", error: "consent" };

  const supabase = createAdminClient();
  if (!supabase) return { status: "error", error: "server" };

  const { error } = await supabase.from("pilot_applications").insert({
    sector: sector.slug,
    clinic_name: business,
    contact_name: contact,
    email,
    phone: text(form, "phone", 40) || null,
    city: text(form, "city", 80) || null,
    specialty: sector.types.some((t) => t.value === type) ? type : null,
    monthly_inquiries: VOLUMES.includes(volume) ? volume : null,
    languages,
    message: text(form, "message", 2000) || null,
    kvkk_consent: true,
    locale: text(form, "locale", 5) || null,
  });

  if (error) {
    console.error("[pilot] insert failed", error.message);
    return { status: "error", error: "server" };
  }
  return { status: "ok" };
}
