import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sendCallAlert } from "@/lib/alerts";
import type { Business } from "@/lib/business";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceLimit, recordCall } from "@/lib/usage";
import { getVapiCall } from "@/lib/vapi";

/**
 * Vapi server URL. On each `end-of-call-report`:
 *  1. record the call's minutes against its business (usage limits),
 *  2. warn / pause the assistant at 80 % / 100 % of the monthly limit,
 *  3. email the owner if the call was flagged (urgent / complaint / person).
 * Authenticated with a shared secret header set on every assistant.
 * Outbound (transient) assistants pass `?b=<business>&dir=outbound`.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  const given = request.headers.get("x-solenne-secret") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { message?: { type?: string; call?: { id?: string } } } | null;
  const message = body?.message;
  if (message?.type !== "end-of-call-report" || !message.call?.id) {
    return NextResponse.json({ ok: true, ignored: message?.type ?? "unknown" });
  }

  // Read the call back from Vapi: the analysis (flags, summary) can land a
  // moment after the report, so retry briefly before giving up.
  let call = await getVapiCall(message.call.id);
  for (let i = 0; i < 3 && call && !call.summary.tr; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    call = await getVapiCall(message.call.id);
  }
  if (!call) return NextResponse.json({ ok: false, error: "call not found" }, { status: 404 });

  // Which business: the transient assistant tells us (?b=), else look up its assistant.
  const supabase = createAdminClient();
  const qBusiness = request.nextUrl.searchParams.get("b");
  const direction = request.nextUrl.searchParams.get("dir") === "outbound" ? "outbound" : "inbound";
  const { data: business } = supabase
    ? qBusiness
      ? await supabase.from("businesses").select("*").eq("id", qBusiness).maybeSingle()
      : call.agentId
        ? await supabase.from("businesses").select("*").eq("vapi_assistant_id", call.agentId).maybeSingle()
        : { data: null }
    : { data: null };

  let limit: string = "house";
  if (business) {
    await recordCall(business.id, call, direction);
    limit = await enforceLimit(business as Business);
  }

  const alert = direction === "inbound" ? await sendCallAlert(call, business?.id) : null;
  return NextResponse.json({ ok: true, limit, alert });
}
