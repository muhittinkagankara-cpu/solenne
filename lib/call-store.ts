/**
 * Our own call history (server-only). Vapi keeps calls for ~14 days; every
 * call is written to the `calls` table by /api/vapi/webhook and the cockpit
 * reads it from here. Reads take the scope `resolveCockpit()` returned, so an
 * owner only ever sees their own business and an admin without a business the
 * house assistant. Rows are deleted after the retention window (lib/retention.ts).
 */
import { connection } from "next/server";
import { callClock, formatDuration, waveFor, type CallKind, type CallRow, type Outcome, type Turn } from "@/lib/calls";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_CALL_SECONDS } from "@/lib/assistant-template";

/** Who is asking: the result of resolveCockpit(). */
export interface CallScope {
  business: { id: string } | null;
  assistantId: string | null;
}

interface DbCall {
  call_id: string;
  assistant_id: string | null;
  kind: CallKind;
  status: string;
  started_at: string;
  duration_seconds: number;
  ended_reason: string | null;
  outcome: Outcome;
  customer_number: string | null;
  customer_name: string | null;
  summary: string | null;
  transcript?: { who: "agent" | "caller"; at: number; text: string }[];
  score: number | string | null;
  urgent: boolean;
  complaint: boolean;
  wants_human: boolean;
  unanswered: string[] | null;
  recording_url: string | null;
  cost_usd: number | string | null;
}

const LITE = "call_id, assistant_id, kind, status, started_at, duration_seconds, ended_reason, outcome, customer_number, customer_name, summary, score, urgent, complaint, wants_human, unanswered, recording_url, cost_usd";

/** A call that still says "in progress" long after the longest possible call lost its end report. */
const STALE_MS = (MAX_CALL_SECONDS + 300) * 1000;

function fromDb(r: DbCall): CallRow {
  const at = new Date(r.started_at);
  const stale = r.status !== "ended" && Date.now() - at.getTime() > STALE_MS;
  const isWeb = r.kind === "web";
  const transcript: Turn[] = (r.transcript ?? []).map((t) => ({ who: t.who, at: t.at, text: { tr: t.text, en: t.text } }));
  const summary = r.summary ?? "";
  return {
    id: r.call_id,
    caller: r.customer_name || r.customer_number || (isWeb ? "Web" : "Unknown"),
    number: r.customer_number ?? (isWeb ? "web" : "—"),
    agentId: r.assistant_id ?? "",
    kind: r.kind,
    endedReason: r.ended_reason ?? undefined,
    startedAt: at.toISOString(),
    ...callClock(at),
    duration: formatDuration(r.duration_seconds),
    durationSec: r.duration_seconds,
    status: stale ? "ended" : r.status,
    outcome: r.outcome,
    sentiment: "neutral",
    wave: waveFor(r.call_id),
    summary: { tr: summary, en: summary },
    actions: [],
    transcript,
    recordingUrl: r.recording_url ?? undefined,
    cost: r.cost_usd === null ? undefined : Number(r.cost_usd),
    score: r.score === null ? undefined : Number(r.score),
    flags: { urgent: r.urgent, complaint: r.complaint, wantsHuman: r.wants_human },
    unanswered: r.unanswered ?? [],
  };
}

/**
 * Calls of the scope, newest first — null when the database isn't configured
 * or the scope has nothing to read. `lite` leaves the transcripts out (stats).
 */
export async function getCalls(scope: CallScope, opts: { limit?: number; sinceDays?: number; lite?: boolean } = {}): Promise<CallRow[] | null> {
  // Always read per request, never at build time.
  await connection();
  const supabase = createAdminClient();
  if (!supabase) return null;
  if (!scope.business && !scope.assistantId) return null;

  let query = supabase.from("calls").select(opts.lite ? LITE : `${LITE}, transcript`);
  query = scope.business ? query.eq("business_id", scope.business.id) : query.is("business_id", null).eq("assistant_id", scope.assistantId!);
  if (opts.sinceDays) query = query.gte("started_at", new Date(Date.now() - opts.sinceDays * 86_400_000).toISOString());
  const { data, error } = await query.order("started_at", { ascending: false }).limit(Math.min(opts.limit ?? 200, 1000));
  if (error) {
    console.error("[calls] read failed", error.message);
    return null;
  }
  return ((data ?? []) as unknown as DbCall[]).map(fromDb);
}

export interface SaveMeta {
  businessId: string | null;
  direction: "inbound" | "outbound";
  /** raw structured data from the post-call analysis */
  structuredData?: Record<string, unknown> | null;
  endedAt?: string | null;
}

/** Writes (or overwrites) one finished call. Idempotent: Vapi may retry the webhook. */
export async function saveCall(call: CallRow, meta: SaveMeta): Promise<boolean> {
  const supabase = createAdminClient();
  if (!supabase) return false;
  const number = call.number && call.number !== "web" && call.number !== "—" ? call.number : null;
  const { error } = await supabase.from("calls").upsert(
    {
      call_id: call.id,
      business_id: meta.businessId,
      assistant_id: call.agentId || null,
      direction: meta.direction,
      kind: call.kind,
      status: "ended",
      started_at: call.startedAt,
      ended_at: meta.endedAt ?? null,
      duration_seconds: call.durationSec,
      ended_reason: call.endedReason ?? null,
      outcome: call.outcome,
      customer_number: number,
      customer_name: call.caller && call.caller !== number && call.caller !== "Web" && call.caller !== "Unknown" ? call.caller : null,
      summary: call.summary.tr || null,
      transcript: call.transcript.map((t) => ({ who: t.who, at: t.at, text: t.text.tr })),
      score: call.score ?? null,
      urgent: Boolean(call.flags?.urgent),
      complaint: Boolean(call.flags?.complaint),
      wants_human: Boolean(call.flags?.wantsHuman),
      appointment_requested: meta.structuredData?.appointment_requested === true,
      structured_data: meta.structuredData ?? null,
      unanswered: call.unanswered ?? [],
      recording_url: call.recordingUrl ?? null,
      cost_usd: call.cost ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "call_id" },
  );
  if (error) console.error("[calls] save failed", error.message);
  return !error;
}

/**
 * A call changed status while running (ringing, in progress…): keep a row so
 * the cockpit's live panel can show it. Never overwrites a finished call —
 * a late status update may arrive after the end-of-call report.
 */
export async function markLive(c: { id: string; status: string; businessId: string | null; assistantId: string | null; direction: "inbound" | "outbound"; kind: CallKind; number: string | null; name: string | null; startedAt: string }) {
  const supabase = createAdminClient();
  if (!supabase) return;
  const { error } = await supabase.from("calls").upsert(
    {
      call_id: c.id,
      business_id: c.businessId,
      assistant_id: c.assistantId,
      direction: c.direction,
      kind: c.kind,
      status: c.status,
      started_at: c.startedAt,
      customer_number: c.number,
      customer_name: c.name,
    },
    { onConflict: "call_id", ignoreDuplicates: true },
  );
  if (error) return console.error("[calls] live insert failed", error.message);
  await supabase.from("calls").update({ status: c.status, updated_at: new Date().toISOString() }).eq("call_id", c.id).neq("status", "ended");
}
