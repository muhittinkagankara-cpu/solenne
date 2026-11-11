import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sendCallAlert } from "@/lib/alerts";
import type { Business } from "@/lib/business";
import { markLive, saveCall } from "@/lib/call-store";
import type { CallKind } from "@/lib/calls";
import { settleOutbound } from "@/lib/reminders";
import { createAdminClient } from "@/lib/supabase/admin";
import { answerTransfer } from "@/lib/transfer";
import { enforceLimit, recordCall } from "@/lib/usage";
import { fetchVapiCall, toRow, type VapiCall } from "@/lib/vapi";

/**
 * Vapi server URL, authenticated with a shared secret header set on every
 * assistant. Outbound (transient) assistants pass `?b=<business>&dir=outbound`
 * plus `appt=<appointment>` or `wl=<waitlist entry>`.
 *
 * - `status-update`: keep a row in `calls` so the live panel can show the call.
 * - `transfer-destination-request`: the assistant wants to hand the caller to
 *   a person — answer with the clinic's phone, or refuse outside its hours.
 * - `end-of-call-report`:
 *    1. store the call (transcript, summary, score, flags, cost) in `calls`,
 *    2. record its minutes and warn / pause the assistant at 80 % / 100 %,
 *    3. settle the reminder / waitlist offer the call was about,
 *    4. email the owner if the call was flagged (urgent / complaint / person).
 */

interface Message {
  type?: string;
  status?: string;
  call?: VapiCall;
  customer?: { number?: string; name?: string };
  analysis?: VapiCall["analysis"];
  artifact?: VapiCall["artifact"];
  endedReason?: string;
  startedAt?: string;
  endedAt?: string;
  cost?: number;
}

export async function POST(request: NextRequest) {
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  const given = request.headers.get("x-solenne-secret") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { message?: Message } | null;
  const message = body?.message;
  const callId = message?.call?.id;
  const handled = ["end-of-call-report", "status-update", "transfer-destination-request"];
  if (!message?.type || !handled.includes(message.type) || !callId) {
    return NextResponse.json({ ok: true, ignored: message?.type ?? "unknown" });
  }

  const q = request.nextUrl.searchParams;
  const qBusiness = q.get("b");
  const apptId = q.get("appt");
  const waitId = q.get("wl");
  const direction = q.get("dir") === "outbound" ? "outbound" : "inbound";
  const kind: CallKind | undefined = apptId ? "reminder" : waitId ? "waitlist_offer" : undefined;

  // Which business: the transient assistant tells us (?b=), else look up its assistant.
  const supabase = createAdminClient();
  const assistantId = message.call?.assistantId ?? null;
  const { data: found } = supabase
    ? qBusiness
      ? await supabase.from("businesses").select("*").eq("id", qBusiness).maybeSingle()
      : assistantId
        ? await supabase.from("businesses").select("*").eq("vapi_assistant_id", assistantId).maybeSingle()
        : { data: null }
    : { data: null };
  const business = (found as Business | null) ?? null;
  const customer = message.call?.customer ?? message.customer;

  /* ── human handoff ───────────────────────────────────────────────────── */
  if (message.type === "transfer-destination-request") {
    return NextResponse.json(await answerTransfer(business, customer?.number ?? null));
  }

  /* ── live status ─────────────────────────────────────────────────────── */
  if (message.type === "status-update") {
    const status = message.status ?? message.call?.status;
    if (status) {
      const row = toRow({ ...message.call!, customer }, kind);
      await markLive({
        id: callId,
        status,
        businessId: business?.id ?? null,
        assistantId,
        direction,
        kind: row.kind,
        number: customer?.number ?? null,
        name: customer?.name ?? null,
        startedAt: row.startedAt,
      });
    }
    return NextResponse.json({ ok: true, status });
  }

  /* ── end of call ─────────────────────────────────────────────────────── */
  // The report carries the call's final data; fields missing from it are
  // taken from the call object.
  let raw: VapiCall = {
    ...message.call!,
    status: "ended",
    customer,
    analysis: message.analysis ?? message.call?.analysis,
    artifact: message.artifact ?? message.call?.artifact,
    endedReason: message.endedReason ?? message.call?.endedReason,
    startedAt: message.startedAt ?? message.call?.startedAt,
    endedAt: message.endedAt ?? message.call?.endedAt,
    cost: message.cost ?? message.call?.cost,
  };
  // The analysis (summary, flags) can land a moment after the report: for a
  // call that was actually answered, read it back from Vapi a few times.
  const answered = Boolean(raw.startedAt && raw.endedAt && Date.parse(raw.endedAt) > Date.parse(raw.startedAt));
  for (let i = 0; i < 3 && answered && !raw.analysis?.summary; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 2000));
    const fresh = await fetchVapiCall(callId);
    if (fresh?.analysis?.summary) raw = { ...raw, ...fresh, status: "ended", customer: fresh.customer ?? customer };
  }
  const call = toRow(raw, kind);

  const stored = await saveCall(call, {
    businessId: business?.id ?? null,
    direction,
    structuredData: raw.analysis?.structuredData ?? null,
    endedAt: raw.endedAt ?? null,
  });

  let limit: string = "house";
  if (business) {
    await recordCall(business.id, call, direction);
    limit = await enforceLimit(business);
  }

  const settled = direction === "outbound" ? await settleOutbound({ apptId, waitId }, call) : null;
  const alert = direction === "inbound" ? await sendCallAlert(call, business?.id) : null;
  return NextResponse.json({ ok: true, stored, limit, settled, alert });
}
