import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser, isAdminEmail } from "@/lib/supabase/server";

/** A business row (one per owner). Server-only. */
export interface Business {
  id: string;
  owner_id: string;
  name: string;
  sector: string;
  business_type: string | null;
  city: string | null;
  address: string | null;
  hours: string | null;
  services: string | null;
  extra_info: string | null;
  collect_fields: string[];
  vapi_assistant_id: string | null;
  phone_number: string | null;
  calendar_id: string | null;
  appointment_minutes: number;
  open_days: number[];
  open_time: string;
  close_time: string;
  sip_server: string | null;
  sip_username: string | null;
  vapi_sip_credential_id: string | null;
  vapi_phone_number_id: string | null;
  plan: string;
  monthly_minutes_limit: number;
  suspended_at: string | null;
  usage_warned_month: string | null;
  /** the clinic's own phone (E.164) calls are transferred to; null = no transfers */
  transfer_phone: string | null;
  /** ISO weekdays on which transfers are allowed */
  transfer_days: number[];
  transfer_from: string;
  transfer_to: string;
  updated_at: string;
}

/** The signed-in owner's business, or null. */
export async function getBusinessFor(ownerId: string): Promise<Business | null> {
  const supabase = createAdminClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("businesses").select("*").eq("owner_id", ownerId).maybeSingle();
  if (error) console.error("[business] load failed", error.message);
  return (data as Business | null) ?? null;
}

/**
 * Which assistant the cockpit shows for this request:
 * - an owner sees only their own business's assistant;
 * - an admin without a business sees the house assistant (VAPI_ASSISTANT_ID);
 * - everyone else sees nothing until they finish /kurulum.
 */
export async function resolveCockpit(): Promise<{
  assistantId: string | null;
  business: Business | null;
  admin: boolean;
}> {
  const user = await getCurrentUser();
  if (!user) return { assistantId: null, business: null, admin: false };
  const admin = isAdminEmail(user.email);
  const business = await getBusinessFor(user.id);
  const assistantId = business?.vapi_assistant_id ?? (admin ? process.env.VAPI_ASSISTANT_ID ?? null : null);
  return { assistantId, business, admin };
}
