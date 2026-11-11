/**
 * Data retention (server-only, KVKK): our own call history (`calls`:
 * transcripts, summaries, recording links), call recordings/transcripts on
 * Vapi and personal booking data are kept for RETENTION_DAYS (default 90) and
 * then deleted. Usage rows (call id, seconds, cost) are kept for billing.
 * Note: Vapi's own plan window (14 days at the time of writing) is shorter,
 * so in practice Vapi drops call history first.
 */
import { createAdminClient } from "@/lib/supabase/admin";

const VAPI_API = "https://api.vapi.ai";
export const retentionDays = () => Math.max(7, Number(process.env.RETENTION_DAYS ?? 90) || 90);

const vapiHeaders = () => ({ Authorization: `Bearer ${process.env.VAPI_API_KEY}`, "User-Agent": "solenne-app" });

/** Deletes every Vapi call of one assistant created before `before` (all of them if omitted). */
export async function deleteVapiCalls(assistantId: string, before?: Date): Promise<number> {
  if (!process.env.VAPI_API_KEY) return 0;
  let deleted = 0;
  // Pages of 100 until nothing older is left (bounded, in case deletes fail).
  for (let page = 0; page < 50; page++) {
    const params = new URLSearchParams({ assistantId, limit: "100" });
    if (before) params.set("createdAtLt", before.toISOString());
    const res = await fetch(`${VAPI_API}/call?${params}`, { headers: vapiHeaders(), cache: "no-store" });
    if (!res.ok) {
      // Vapi only serves its plan's history window (e.g. 14 days); asking for
      // older calls is a 400 — they're already gone from Vapi's side.
      if (res.status !== 400) console.error("[retention] list calls", res.status);
      break;
    }
    const calls = (await res.json()) as { id: string }[];
    if (calls.length === 0) break;
    let progress = 0;
    for (const c of calls) {
      const del = await fetch(`${VAPI_API}/call/${c.id}`, { method: "DELETE", headers: vapiHeaders(), cache: "no-store" });
      if (del.ok) {
        deleted++;
        progress++;
      }
    }
    if (progress === 0) break;
  }
  return deleted;
}

/**
 * Deletes single Vapi calls by id. Our outbound calls (reminders, waitlist
 * offers) run on inline assistants, so they can't be found by assistant id.
 */
export async function deleteVapiCallsById(ids: string[]): Promise<number> {
  if (!process.env.VAPI_API_KEY) return 0;
  let deleted = 0;
  for (const id of ids) {
    const del = await fetch(`${VAPI_API}/call/${id}`, { method: "DELETE", headers: vapiHeaders(), cache: "no-store" });
    if (del.ok) deleted++;
  }
  return deleted;
}

/** Daily: drop everything older than the retention window. */
export async function applyRetention(now = new Date()) {
  const cutoff = new Date(now.getTime() - retentionDays() * 86_400_000);
  const supabase = createAdminClient();
  const assistantIds = new Set<string>();
  if (process.env.VAPI_ASSISTANT_ID) assistantIds.add(process.env.VAPI_ASSISTANT_ID);

  let appointments = 0;
  let waitlist = 0;
  let stored = 0;
  if (supabase) {
    // Our own call history: transcripts, summaries and recording links.
    const c = await supabase.from("calls").delete({ count: "exact" }).lt("started_at", cutoff.toISOString());
    if (c.error) console.error("[retention] calls", c.error.message);
    stored = c.count ?? 0;

    const { data } = await supabase.from("businesses").select("vapi_assistant_id").not("vapi_assistant_id", "is", null);
    for (const b of data ?? []) assistantIds.add(b.vapi_assistant_id as string);

    const a = await supabase.from("appointments").delete({ count: "exact" }).lt("starts_at", cutoff.toISOString());
    appointments = a.count ?? 0;
    const w = await supabase.from("waitlist").delete({ count: "exact" }).lt("wanted_date", cutoff.toISOString().slice(0, 10));
    waitlist = w.count ?? 0;
  }

  let calls = 0;
  for (const id of assistantIds) calls += await deleteVapiCalls(id, cutoff);
  return { cutoff: cutoff.toISOString(), calls, storedCalls: stored, appointments, waitlist };
}
