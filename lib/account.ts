/**
 * Account & data deletion (KVKK right to erasure). Server-only. Removes, for
 * one owner: their Vapi phone line, SIP credential, every call (recordings and
 * transcripts) and the assistant itself, then the auth user — which cascades
 * to the business, appointments, waitlist and usage rows in Supabase.
 * Events already written to the owner's own Google Calendar are theirs and
 * are left untouched.
 */
import { getBusinessFor } from "@/lib/business";
import { deleteVapiCalls } from "@/lib/retention";
import { createAdminClient } from "@/lib/supabase/admin";

const VAPI_API = "https://api.vapi.ai";

async function vapiDelete(path: string) {
  if (!process.env.VAPI_API_KEY) return;
  const res = await fetch(`${VAPI_API}${path}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${process.env.VAPI_API_KEY}`, "User-Agent": "solenne-app" },
    cache: "no-store",
  });
  // 404 = already gone, which is fine.
  if (!res.ok && res.status !== 404) throw new Error(`Vapi DELETE ${path} → ${res.status}`);
}

export async function deleteAccount(userId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = createAdminClient();
  if (!supabase) return { ok: false, error: "db" };
  const business = await getBusinessFor(userId);

  try {
    if (business?.vapi_phone_number_id) await vapiDelete(`/phone-number/${business.vapi_phone_number_id}`);
    if (business?.vapi_sip_credential_id) await vapiDelete(`/credential/${business.vapi_sip_credential_id}`);
    if (business?.vapi_assistant_id) {
      await deleteVapiCalls(business.vapi_assistant_id);
      await vapiDelete(`/assistant/${business.vapi_assistant_id}`);
    }
  } catch (err) {
    console.error("[account] vapi cleanup failed", err);
    return { ok: false, error: "vapi" };
  }

  const { error } = await supabase.auth.admin.deleteUser(userId);
  if (error) {
    console.error("[account] delete user failed", error.message);
    return { ok: false, error: "db" };
  }
  return { ok: true };
}
